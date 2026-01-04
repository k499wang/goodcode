import type { ToolDefinition } from '../api/types.js'
import { formatToolDescriptions } from './tools.js'

export interface SystemPromptConfig {
  core: string
  tools: ToolDefinition[]
  globalRules?: string
  projectRules?: string
  agentPrompt?: string
  cliOverride?: string
  environmentContext?: string
}

export function buildSystemPrompt(config: SystemPromptConfig): string {
  const sections: string[] = []
  sections.push(config.core)
  if (config.environmentContext) {
    sections.push(`## Environment Context\n${config.environmentContext}`)
  }
  sections.push(formatToolDescriptions(config.tools))
  if (config.globalRules) sections.push(`## Global Rules\n${config.globalRules}`)
  if (config.projectRules) sections.push(`## Project Rules\n${config.projectRules}`)
  if (config.agentPrompt) sections.push(`## Agent Instructions\n${config.agentPrompt}`)
  if (config.cliOverride) sections.push(`## Additional Instructions\n${config.cliOverride}`)
  return sections.filter(Boolean).join('\n\n')
}
