import type { Tool, ToolContext, ToolResult } from '../types.js'
import type { JsonSchema } from '../../api/types.js'
import { taskManager } from './taskManager.js'

export function createTaskOutputTool(): Tool {
  return {
    name: 'task_output',
    description: `Retrieve output from a running or completed background task.

USAGE:
- Takes a task_id from a previous Task tool call with run_in_background: true
- Returns the task output along with status information
- Use block: true (default) to wait for task completion
- Use block: false for non-blocking check of current status

PARAMETERS:
- task_id (required): The task ID returned when starting a background task
- block (optional): Whether to wait for completion (default: true)
- timeout (optional): Max wait time in milliseconds (default: 30000, max: 600000)

EXAMPLES:
1. Wait for task to complete:
   { "task_id": "abc12345" }

2. Check status without waiting:
   { "task_id": "abc12345", "block": false }

3. Wait with custom timeout:
   { "task_id": "abc12345", "timeout": 60000 }`,
    parameters: {
      type: 'object',
      properties: {
        task_id: {
          type: 'string',
          description: 'The task ID to get output from'
        },
        block: {
          type: 'boolean',
          description: 'Whether to wait for completion (default: true)'
        },
        timeout: {
          type: 'number',
          description: 'Max wait time in milliseconds (default: 30000, max: 600000)'
        }
      },
      required: ['task_id']
    } as JsonSchema,

    async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
      const taskId = String(args.task_id ?? '')
      const block = args.block !== false // Default to true
      const timeout = Math.min(Number(args.timeout) || 30000, 600000)

      if (!taskId.trim()) {
        return { content: 'task_id is required', isError: true }
      }

      // Get task (or wait for it)
      let task = taskManager.getTask(taskId)

      if (!task) {
        // List available tasks to help user
        const allTasks = taskManager.getAllTasks()
        if (allTasks.length === 0) {
          return { content: `Task "${taskId}" not found. No background tasks have been started.`, isError: true }
        }
        const taskList = allTasks
          .slice(0, 5)
          .map((t) => `- ${t.id}: ${t.description} (${t.status})`)
          .join('\n')
        return {
          content: `Task "${taskId}" not found.\n\nRecent tasks:\n${taskList}`,
          isError: true
        }
      }

      // If blocking and task is still running, wait for it
      if (block && task.status === 'running') {
        task = await taskManager.waitForTask(taskId, timeout)
        if (!task) {
          return { content: `Task "${taskId}" not found after waiting`, isError: true }
        }
      }

      // Format the response
      const duration = task.completedAt
        ? Math.round((task.completedAt.getTime() - task.startedAt.getTime()) / 1000)
        : Math.round((Date.now() - task.startedAt.getTime()) / 1000)

      const header = [
        `Task ID: ${task.id}`,
        `Agent: ${task.agentType}`,
        `Status: ${task.status}`,
        `Duration: ${duration}s`,
        `Description: ${task.description}`
      ].join('\n')

      if (task.status === 'running') {
        return {
          content: `${header}\n\n[Task is still running. Use block: true to wait for completion.]`,
          isError: false
        }
      }

      if (task.status === 'error') {
        return {
          content: `${header}\n\nError:\n${task.error}`,
          isError: true
        }
      }

      return {
        content: `${header}\n\nResult:\n${task.result}`,
        isError: false
      }
    }
  }
}
