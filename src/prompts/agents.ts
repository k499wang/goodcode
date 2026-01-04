import type { ToolDefinition } from '../api/types.js'
import type { AgentDefinition } from './loader.js'

export function formatAgentPrompt(agent?: AgentDefinition): string | undefined {
  return agent?.prompt
}

interface ToolResolution {
  toolDefinitions: ToolDefinition[]
  allowedToolNames?: string[]
}

export function resolveAgentTools(
  agent: AgentDefinition | undefined,
  toolDefinitions: ToolDefinition[]
): ToolResolution {
  if (!agent?.tools) {
    return { toolDefinitions }
  }

  const entries = Object.entries(agent.tools)
  const hasAllowlist = entries.some(([, enabled]) => enabled === true)
  const allowed = new Set<string>()

  if (hasAllowlist) {
    for (const tool of toolDefinitions) {
      if (agent.tools[tool.function.name] === true) {
        allowed.add(tool.function.name)
      }
    }
  } else {
    for (const tool of toolDefinitions) {
      if (agent.tools[tool.function.name] !== false) {
        allowed.add(tool.function.name)
      }
    }
  }

  const filtered = toolDefinitions.filter((tool) => allowed.has(tool.function.name))
  return {
    toolDefinitions: filtered,
    allowedToolNames: Array.from(allowed)
  }
}
