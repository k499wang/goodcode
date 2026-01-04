import type { CommandContext, CommandOutcome } from './types.js'

export function configCommand(context: CommandContext): CommandOutcome {
  const { config } = context
  const payload = {
    baseUrl: config.baseUrl,
    model: config.model,
    theme: config.theme,
    showThinking: config.showThinking,
    showPipeline: config.showPipeline,
    trustMode: config.trustMode,
    readOnly: config.readOnly,
    maxTokens: config.maxTokens,
    maxSteps: config.maxSteps,
    temperature: config.temperature
  }
  return { type: 'message', content: JSON.stringify(payload, null, 2) }
}
