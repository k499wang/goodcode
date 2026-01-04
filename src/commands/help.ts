import type { CommandOutcome } from './types.js'

export function helpCommand(): CommandOutcome {
  return {
    type: 'message',
    content: [
      'Commands:',
      '/model [name]  - List or set model',
      '/agent [name]  - List or set agent',
      '/clear         - Clear conversation',
      '/config        - Show current config',
      '/trust         - Toggle trust mode',
      '/rules         - Show active system prompt',
      '/exit          - Exit'
    ].join('\n')
  }
}
