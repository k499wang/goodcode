import type { CommandContext, CommandOutcome } from './types.js'

export function modelCommand(arg: string | undefined, context: CommandContext): CommandOutcome {
  if (!arg) {
    return { type: 'show-model-selector', models: context.models, current: context.config.model }
  }
  if (!context.models.includes(arg)) {
    return { type: 'message', content: `Unknown model: ${arg}` }
  }
  return { type: 'set-model', model: arg }
}
