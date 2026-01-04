import path from 'node:path'
import { program } from 'commander'
import { render } from 'ink'
import { loadConfig } from './config/index.js'
import { CorethinkClient } from './api/client.js'
import { createDefaultToolRegistry } from './tools/index.js'
import { ToolExecutor } from './tools/executor.js'
import { PermissionBroker } from './permissions/prompts.js'
import { PermissionManager } from './permissions/index.js'
import { CORE_PROMPT } from './prompts/core.js'
import { buildSystemPrompt } from './prompts/index.js'
import { resolveAgentTools } from './prompts/agents.js'
import { findAgent, loadAgents, loadGlobalRules, loadProjectInstructions } from './prompts/loader.js'
import { UIApp } from './ui/app.js'
import { ErrorBoundary } from './ui/components/ErrorBoundary.js'
import { Conversation } from './agent/conversation.js'
import type { ChatCompletionRequest, Message } from './api/types.js'
import { AgentController } from './agent/index.js'
import { MODELS } from './api/models.js'
import { setTaskToolDependencies } from './tools/agent/task.js'
import { COMPACTION_PROMPT } from './prompts/compaction.js'
import { collectEnvironmentContext } from './prompts/environment.js'

export async function run(): Promise<void> {
  program
    .name('corethink')
    .argument('[prompt...]', 'Prompt for non-interactive mode')
    .option('--model <model>', 'Model name')
    .option('--agent <agent>', 'Agent/persona name')
    .option('--trust', 'Enable trust mode')
    .option('--read-only', 'Enable read-only mode')
    .option('--system-prompt <text>', 'Append system prompt instructions')
    .option('--system-prompt-file <path>', 'Load system prompt from file')
    .option('--max-steps <number>', 'Max model/tool steps per request')
    .option('--no-project-rules', 'Disable CORETHINK.md')
    .option('--no-global-rules', 'Disable global rules file')
    .option('--cwd <path>', 'Set working directory')
    .option('--debug', 'Enable debug logging')

  program.parse()
  const args = program.args
  const opts = program.opts()

  if (opts.cwd) {
    process.chdir(path.resolve(opts.cwd))
  }

  const trustOverride = process.argv.includes('--trust') ? true : undefined
  const readOnlyOverride = process.argv.includes('--read-only') ? true : undefined

  const maxStepsOverride = opts.maxSteps !== undefined ? Number(opts.maxSteps) : undefined

  const config = await loadConfig({
    model: opts.model,
    agent: opts.agent,
    trustMode: trustOverride,
    readOnly: readOnlyOverride,
    maxSteps: Number.isFinite(maxStepsOverride) ? maxStepsOverride : undefined,
    systemPrompt: opts.systemPrompt,
    systemPromptFile: opts.systemPromptFile,
    disableProjectRules: opts.projectRules === false,
    disableGlobalRules: opts.globalRules === false,
    cwd: process.cwd(),
    debug: Boolean(opts.debug)
  })

  if (!config.apiKey) {
    process.stderr.write('CORETHINK_API_KEY is required.\n')
    process.exit(1)
  }

  const registry = createDefaultToolRegistry()
  const broker = new PermissionBroker()
  const permissionMode = config.readOnly ? 'read-only' : config.trustMode ? 'trust' : 'default'
  const permissionManager = new PermissionManager({ mode: permissionMode, broker })
  const executor = new ToolExecutor({
    registry,
    permissions: permissionManager,
    workspaceRoot: path.resolve(config.cwd),
    cwd: config.cwd
  })

  const [projectRules, globalRules, agents] = await Promise.all([
    config.projectRulesEnabled ? loadProjectInstructions(config.cwd) : Promise.resolve(undefined),
    config.globalRulesEnabled ? loadGlobalRules() : Promise.resolve(undefined),
    loadAgents(config.cwd)
  ])
  const environmentContext = await collectEnvironmentContext(config.cwd)

  const resolveAgent = (agentName?: string) => {
    const agent = agentName && agentName !== 'default' ? findAgent(agents, agentName) : undefined
    const toolDefinitions = registry.definitions()
    const toolResolution = resolveAgentTools(agent, toolDefinitions)
    const systemPrompt = buildSystemPrompt({
      core: CORE_PROMPT,
      tools: toolResolution.toolDefinitions,
      globalRules,
      projectRules,
      agentPrompt: agent?.prompt,
      cliOverride: config.systemPrompt,
      environmentContext
    })

    return {
      agent,
      systemPrompt,
      allowedTools: toolResolution.allowedToolNames,
      temperature: agent?.temperature,
      maxSteps: agent?.maxSteps,
      model: agent?.model
    }
  }

  const client = new CorethinkClient({
    baseUrl: config.baseUrl,
    apiKey: config.apiKey,
    model: config.model,
    debug: config.debug
  })

  // Initialize the Task tool with dependencies for spawning subagents
  setTaskToolDependencies({
    client,
    getRestrictedTools: () => registry.subagentDefinitions(),
    executeToolCall: (toolCall, signal) => executor.executeToolCall(toolCall, signal)
  })

  if (args.length > 0) {
    const prompt = args.join(' ').trim()
    if (!prompt) return
    const resolved = resolveAgent(config.agent)
    const nonInteractivePermissions = new PermissionManager({ mode: permissionMode, autoApprove: true })
    const nonInteractiveExecutor = new ToolExecutor({
      registry,
      permissions: nonInteractivePermissions,
      workspaceRoot: path.resolve(config.cwd),
      cwd: config.cwd,
      allowedTools: resolved.allowedTools
    })
    await runNonInteractive(prompt, {
      client,
      executor: nonInteractiveExecutor,
      registry,
      systemPrompt: resolved.systemPrompt,
      model: resolved.model ?? config.model,
      temperature: resolved.temperature ?? config.temperature,
      maxTokens: config.maxTokens,
      maxSteps: resolved.maxSteps ?? config.maxSteps
    })
    return
  }

  const resolved = resolveAgent(config.agent)
  const agent = new AgentController({
    client,
    toolRegistry: registry,
    toolExecutor: executor,
    systemPrompt: resolved.systemPrompt,
    model: resolved.model ?? config.model,
    temperature: resolved.temperature ?? config.temperature,
    maxTokens: config.maxTokens,
    maxSteps: resolved.maxSteps ?? config.maxSteps,
    allowedTools: resolved.allowedTools
  })

  // Set up automatic context compaction
  agent.setCompactionCallback(async (messages) => {
    // Format messages for summarization
    const parts: string[] = []
    for (const msg of messages) {
      if (msg.role === 'system') continue
      if (msg.role === 'user') {
        parts.push(`USER: ${msg.content}`)
      } else if (msg.role === 'assistant') {
        let content = msg.content || ''
        if (msg.tool_calls && msg.tool_calls.length > 0) {
          const toolNames = msg.tool_calls.map((tc) => tc.function.name).join(', ')
          content += ` [Used tools: ${toolNames}]`
        }
        if (content.trim()) {
          parts.push(`CORETHINK: ${content}`)
        }
      } else if (msg.role === 'tool') {
        // Truncate long tool results
        const truncated =
          msg.content.length > 500 ? msg.content.slice(0, 500) + '\n... [truncated]' : msg.content
        parts.push(`TOOL RESULT (${msg.tool_call_id || 'unknown'}):\n${truncated}`)
      }
    }

    const response = await client.chatCompletion({
      messages: [
        { role: 'system', content: COMPACTION_PROMPT },
        { role: 'user', content: `Please create a summary of the following conversation:\n\n${parts.join('\n\n')}` }
      ],
      temperature: 0
    })

    return response.choices[0]?.message?.content ?? ''
  })

  const agentDefinitions = [
    { name: 'default', description: 'Built-in default agent.', prompt: '' },
    ...agents
  ].filter((agent, index, all) => all.findIndex((item) => item.name === agent.name) === index)

  render(
    <ErrorBoundary>
      <UIApp
        agent={agent}
        permissionBroker={broker}
        permissionManager={permissionManager}
        initialConfig={config}
        models={[...MODELS]}
        agents={agentDefinitions}
        buildSystemPrompt={(agentName?: string) => resolveAgent(agentName).systemPrompt}
        resolveAgentSettings={(agentName?: string) => {
          const resolvedAgent = resolveAgent(agentName)
          return {
            model: resolvedAgent.model,
            temperature: resolvedAgent.temperature,
            maxSteps: resolvedAgent.maxSteps,
            allowedTools: resolvedAgent.allowedTools
          }
        }}
      />
    </ErrorBoundary>
  )
}

interface NonInteractiveOptions {
  client: CorethinkClient
  executor: ToolExecutor
  registry: ReturnType<typeof createDefaultToolRegistry>
  systemPrompt: string
  model?: string
  temperature?: number
  maxTokens?: number
  maxSteps?: number
}

async function runNonInteractive(prompt: string, options: NonInteractiveOptions): Promise<void> {
  const conversation = new Conversation(options.systemPrompt)
  conversation.addMessage({ role: 'user', content: prompt })
  let steps = 0
  let consecutiveContinuations = 0
  const maxContinuations = 5 // Prevent infinite continuation loops

  while (true) {
    if (options.maxSteps !== undefined && steps >= options.maxSteps) {
      process.stderr.write('Max steps reached. Send another message to continue.\n')
      break
    }
    steps += 1
    const tools = options.registry.definitions()
    const request: ChatCompletionRequest = {
      model: options.model,
      messages: conversation.list(),
      tools,
      temperature: options.temperature,
      max_tokens: options.maxTokens
    }

    const response = await options.client.chatCompletion(request)
    const choice = response.choices[0]
    const message = choice.message
    const toolCalls = message.tool_calls ?? []
    const content = message.content ?? ''
    const finishReason = choice.finish_reason

    if (content) {
      process.stdout.write(`${content}\n`)
    }

    const assistantMessage: Message = {
      role: 'assistant',
      content,
      tool_calls: toolCalls.length > 0 ? toolCalls : undefined
    }
    conversation.addMessage(assistantMessage)

    // Handle truncated responses - continue if the model was cut off
    if (finishReason === 'length') {
      consecutiveContinuations++
      if (consecutiveContinuations >= maxContinuations) {
        process.stderr.write('Response too long - max continuations reached.\n')
        break
      }
      // Add a continuation prompt to get the rest of the response
      conversation.addMessage({
        role: 'user',
        content: 'Continue from where you left off. Do not repeat what you already said.'
      })
      continue
    }

    // Reset continuation counter on successful completion
    consecutiveContinuations = 0

    // If there are tool calls, execute them and continue the loop
    if (toolCalls.length > 0) {
      for (const toolCall of toolCalls) {
        const result = await options.executor.executeToolCall(toolCall)
        conversation.addMessage({ role: 'tool', tool_call_id: toolCall.id, content: result.content })
      }
      continue
    }

    // No tool calls and not truncated - we're done
    if (finishReason === 'stop' || finishReason === null || finishReason === undefined) {
      break
    }

    // Handle tool_calls finish reason but no actual tool calls (edge case)
    if (finishReason === 'tool_calls' && toolCalls.length === 0) {
      conversation.addMessage({
        role: 'user',
        content: 'You indicated you wanted to use a tool but none was specified. Please try again.'
      })
      continue
    }

    // Unknown finish reason - break to avoid infinite loop
    process.stderr.write(`Unexpected finish reason: ${finishReason}\n`)
    break
  }
}
