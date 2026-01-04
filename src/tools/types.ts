import type { JsonSchema } from '../api/types.js'

export interface ToolResult {
  content: string
  isError?: boolean
}

export interface ToolContext {
  cwd: string
  workspaceRoot: string
  signal?: AbortSignal
}

export interface Tool {
  name: string
  description: string
  parameters: JsonSchema
  execute: (args: Record<string, unknown>, context: ToolContext) => Promise<ToolResult>
}
