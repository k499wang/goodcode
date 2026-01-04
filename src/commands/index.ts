import type { CommandContext, CommandHandler, CommandOutcome } from './types.js'
import { helpCommand } from './help.js'
import { clearCommand } from './clear.js'
import { exitCommand } from './exit.js'
import { configCommand } from './config.js'
import { modelCommand } from './model.js'
import { agentCommand } from './agent.js'
import { trustCommand } from './trust.js'
import { rulesCommand } from './rules.js'

export function createCommandHandler(context: CommandContext): CommandHandler {
  return async (input: string): Promise<CommandOutcome> => {
    if (!input.startsWith('/')) return { type: 'noop' }
    const [command, ...rest] = input.slice(1).trim().split(/\s+/)
    const arg = rest.join(' ').trim() || undefined

    switch (command) {
      case 'help':
        return helpCommand()
      case 'clear':
        return clearCommand()
      case 'exit':
        return exitCommand()
      case 'config':
        return configCommand(context)
      case 'model':
        return modelCommand(arg, context)
      case 'agent':
        return agentCommand(arg, context)
      case 'trust':
        return trustCommand(context)
      case 'rules':
        return rulesCommand(context)
      default:
        return { type: 'message', content: `Unknown command: /${command}` }
    }
  }
}
