import path from 'node:path'
import type { ToolCall } from '../api/types.js'
import type { ToolContext, ToolResult } from './types.js'
import { ToolRegistry } from './index.js'
import { PermissionManager } from '../permissions/index.js'
import { isBlockedShellCommand, toolRisk } from '../permissions/rules.js'

export interface ToolExecutorOptions {
  registry: ToolRegistry
  permissions: PermissionManager
  workspaceRoot: string
  cwd: string
  allowedTools?: string[]
}

export class ToolExecutor {
  private registry: ToolRegistry
  private permissions: PermissionManager
  private workspaceRoot: string
  private cwd: string
  private allowedTools?: Set<string>

  constructor(options: ToolExecutorOptions) {
    this.registry = options.registry
    this.permissions = options.permissions
    this.workspaceRoot = options.workspaceRoot
    this.cwd = options.cwd
    this.allowedTools = options.allowedTools ? new Set(options.allowedTools) : undefined
  }

  setAllowedTools(tools?: string[]): void {
    this.allowedTools = tools && tools.length > 0 ? new Set(tools) : undefined
  }

  async executeToolCall(toolCall: ToolCall, signal?: AbortSignal): Promise<ToolResult> {
    const rawName = toolCall.function.name
    let tool = this.registry.get(rawName)
    if (!tool && rawName.includes('.')) {
      const fallback = rawName.split('.').pop()
      if (fallback) {
        tool = this.registry.get(fallback)
      }
    }
    if (!tool && rawName.includes('/')) {
      const fallback = rawName.split('/').pop()
      if (fallback) {
        tool = this.registry.get(fallback)
      }
    }
    if (!tool) {
      return { content: `Tool not found: ${toolCall.function.name}`, isError: true }
    }

    if (this.allowedTools && !this.allowedTools.has(tool.name)) {
      return { content: `Tool disabled for current agent: ${tool.name}`, isError: true }
    }

    let args: Record<string, unknown> = {}
    if (toolCall.function.arguments) {
      try {
        args = JSON.parse(toolCall.function.arguments)
      } catch (error) {
        return { content: `Invalid tool arguments: ${String(error)}`, isError: true }
      }
    }

    const approval = await this.requiresApproval(tool.name, args)
    if (approval && !(await this.permissions.check(tool.name, approval.detail, approval.forcePrompt))) {
      return { content: `Permission denied for tool: ${tool.name}`, isError: true }
    }

    if (tool.name === 'bash') {
      const command = String(args.command ?? '')
      if (isBlockedShellCommand(command)) {
        return { content: 'Blocked command by policy', isError: true }
      }
    }

    const context: ToolContext = {
      cwd: this.cwd,
      workspaceRoot: this.workspaceRoot,
      signal
    }

    try {
      return await tool.execute(args, context)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return { content: message, isError: true }
    }
  }

  private async requiresApproval(
    toolName: string,
    args: Record<string, unknown>
  ): Promise<{ detail: string; forcePrompt: boolean } | undefined> {
    const risk = toolRisk(toolName)
    if (risk !== 'safe') {
      return { detail: `${toolName} requires approval`, forcePrompt: false }
    }

    if (['read', 'write', 'edit', 'glob', 'grep'].includes(toolName)) {
      const pathArg = args.path ? String(args.path) : undefined
      if (!pathArg) return undefined
      const resolved = path.resolve(this.cwd, pathArg)
      if (!resolved.startsWith(this.workspaceRoot)) {
        return { detail: `Access outside workspace: ${resolved}`, forcePrompt: true }
      }
    }

    return undefined
  }
}
