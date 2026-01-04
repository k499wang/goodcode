import type { CommandContext, CommandOutcome } from './types.js'

export function rulesCommand(context: CommandContext): CommandOutcome {
  const content = context.buildSystemPrompt(context.config.agent)
  return { type: 'show-rules', content }
}
