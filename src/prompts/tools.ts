import type { ToolDefinition } from '../api/types.js'
import { TOOL_DESCRIPTIONS } from './toolDescriptions.js'

export function formatToolDescriptions(tools: ToolDefinition[]): string {
  const sections = tools.map((tool) => {
    const description = TOOL_DESCRIPTIONS[tool.function.name] ?? tool.function.description
    return `### ${tool.function.name}\n${description.trim()}`
  })
  return ['## Tool Descriptions', ...sections].join('\n\n')
}
