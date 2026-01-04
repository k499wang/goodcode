import type { PermissionRisk } from './prompts.js'

const BLOCKED_COMMANDS = [
  /\brm\s+-rf\b/i,
  /\brm\s+-fr\b/i,
  /\bmkfs\b/i,
  /\bdd\b\s+if=/i
]

export function isBlockedShellCommand(command: string): boolean {
  return BLOCKED_COMMANDS.some((pattern) => pattern.test(command))
}

export function toolRisk(toolName: string): PermissionRisk | 'safe' {
  switch (toolName) {
    case 'read':
    case 'glob':
    case 'grep':
    case 'ls':
    case 'git_status':
    case 'git_diff':
    case 'task_output': // Just retrieves results from already-approved tasks
      return 'safe'
    case 'task': // Spawns read-only subagents
      return 'exec'
    case 'write':
    case 'edit':
      return 'write'
    case 'bash':
      return 'exec'
    case 'git_commit':
      return 'vcs'
    case 'web_search':
    case 'web_fetch':
      return 'net'
    default:
      return 'exec'
  }
}
