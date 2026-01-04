import type { CommandContext, CommandOutcome } from './types.js'

export function trustCommand(context: CommandContext): CommandOutcome {
  const next = !context.config.trustMode
  return { type: 'toggle-trust', trustMode: next }
}
