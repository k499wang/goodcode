import type { Tool, ToolContext, ToolResult } from '../types.js'
import type { JsonSchema, Message, ToolCall, ToolDefinition } from '../../api/types.js'
import type { CorethinkClient } from '../../api/client.js'
import { getSubagentType, listSubagentTypes } from '../../prompts/agents/index.js'
import { taskManager } from './taskManager.js'

export interface TaskToolDependencies {
  client: CorethinkClient
  getRestrictedTools: () => ToolDefinition[]
  executeToolCall: (toolCall: ToolCall, signal?: AbortSignal) => Promise<ToolResult>
}

let dependencies: TaskToolDependencies | undefined

export function setTaskToolDependencies(deps: TaskToolDependencies): void {
  dependencies = deps
}

function buildToolDescription(): string {
  return `Launch a specialized subagent to handle complex tasks autonomously.

SUBAGENT TYPES:
- build: Execute code changes. Has access to edit, write, bash. Use for implementing features or fixes.
- plan: Investigation and planning. Read-only. Use to analyze code and create implementation plans.
- explore: Fast codebase exploration. Read-only. Use to understand structure, find files, trace code paths.

WHEN TO USE:
- build: When you need to make changes in a separate context
- plan: When you need a detailed analysis or implementation plan
- explore: When you need to search/understand a large codebase

WHEN NOT TO USE:
- Simple single-file reads (use read directly)
- Basic grep/glob operations

EXECUTION:
- Tasks run synchronously by default
- Use run_in_background: true only for parallel tasks
- Provide detailed prompts so agents can work autonomously`
}

export function createTaskTool(): Tool {
  return {
    name: 'task',
    description: buildToolDescription(),
    parameters: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'The task for the agent to perform. Be specific and detailed.'
        },
        subagent_type: {
          type: 'string',
          enum: ['build', 'plan', 'explore'],
          description: 'The type of specialized agent to use.'
        },
        description: {
          type: 'string',
          description: 'A short (3-5 word) description of the task'
        },
        run_in_background: {
          type: 'boolean',
          description: 'Set to true to run this agent in the background. Use TaskOutput to get results later.'
        }
      },
      required: ['prompt', 'subagent_type']
    } as JsonSchema,

    async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
      if (!dependencies) {
        return { content: 'Task tool not initialized - missing dependencies', isError: true }
      }

      const prompt = String(args.prompt ?? '')
      const agentTypeName = String(args.subagent_type ?? 'general')
      const description = String(args.description ?? 'Task')
      const runInBackground = Boolean(args.run_in_background)

      if (!prompt.trim()) {
        return { content: 'Task prompt is required', isError: true }
      }

      // Get agent type configuration
      const agentType = getSubagentType(agentTypeName)
      if (!agentType) {
        const validTypes = listSubagentTypes().map((t) => t.name).join(', ')
        return {
          content: `Unknown agent type: ${agentTypeName}. Valid types: ${validTypes}`,
          isError: true
        }
      }

      // Background execution
      if (runInBackground) {
        const taskId = taskManager.createTask(description, agentType.name)

        // Run the agent in the background (don't await)
        runAgentAsync(prompt, agentType, taskId, context.signal).catch(() => {
          // Errors are captured in the task manager
        })

        return {
          content: `Background task started.\n\nTask ID: ${taskId}\nAgent: ${agentType.name}\nDescription: ${description}\n\nUse TaskOutput with task_id "${taskId}" to get results.`,
          isError: false
        }
      }

      // Synchronous execution
      return await runAgent(prompt, agentType, context.signal)
    }
  }
}

interface AgentTypeConfig {
  name: string
  prompt: string
  tools: string[]
  maxSteps: number
  temperature: number
}

async function runAgent(
  prompt: string,
  agentType: AgentTypeConfig,
  signal?: AbortSignal
): Promise<ToolResult> {
  if (!dependencies) {
    return { content: 'Task tool not initialized', isError: true }
  }

  const { client, getRestrictedTools, executeToolCall } = dependencies

  // Filter tools to only those allowed for this agent type
  const allTools = getRestrictedTools()
  const allowedToolSet = new Set(agentType.tools)
  const tools = allTools.filter((t) => allowedToolSet.has(t.function.name))

  // Build conversation for subagent
  const messages: Message[] = [
    { role: 'system', content: agentType.prompt },
    { role: 'user', content: prompt }
  ]

  let steps = 0
  const maxSteps = agentType.maxSteps
  let finalResponse = ''

  try {
    while (steps < maxSteps) {
      steps++

      const response = await client.chatCompletion(
        {
          messages,
          tools,
          tool_choice: tools.length > 0 ? 'auto' : undefined,
          temperature: agentType.temperature
        },
        signal
      )

      const choice = response.choices[0]
      const content = choice?.message?.content ?? ''
      const toolCalls = choice?.message?.tool_calls ?? []
      const finishReason = choice?.finish_reason

      // Add assistant message to conversation
      messages.push({
        role: 'assistant',
        content,
        tool_calls: toolCalls.length > 0 ? toolCalls : undefined
      })

      // Handle truncated responses
      if (finishReason === 'length') {
        messages.push({
          role: 'user',
          content: 'Continue from where you left off.'
        })
        finalResponse += content
        continue
      }

      // Execute tool calls if any
      if (toolCalls.length > 0) {
        for (const toolCall of toolCalls) {
          // Only execute tools allowed for this agent type
          if (!allowedToolSet.has(toolCall.function.name)) {
            messages.push({
              role: 'tool',
              tool_call_id: toolCall.id,
              content: `Tool '${toolCall.function.name}' is not available for this agent type.`
            })
            continue
          }

          const result = await executeToolCall(toolCall, signal)
          messages.push({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: result.content
          })
        }
        continue
      }

      // No tool calls - we're done
      finalResponse += content
      break
    }

    if (steps >= maxSteps) {
      finalResponse += `\n\n[${agentType.name} agent reached maximum steps (${maxSteps})]`
    }

    return {
      content: finalResponse || `[${agentType.name} agent returned no response]`,
      isError: false
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { content: `${agentType.name} agent error: ${message}`, isError: true }
  }
}

async function runAgentAsync(
  prompt: string,
  agentType: AgentTypeConfig,
  taskId: string,
  signal?: AbortSignal
): Promise<void> {
  try {
    const result = await runAgent(prompt, agentType, signal)
    if (result.isError) {
      taskManager.failTask(taskId, result.content)
    } else {
      taskManager.completeTask(taskId, result.content)
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    taskManager.failTask(taskId, message)
  }
}
