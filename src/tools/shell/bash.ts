import { execa } from 'execa'
import type { Tool } from '../types.js'

export function createBashTool(): Tool {
  return {
    name: 'bash',
    description: 'Execute a shell command',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Command to execute' },
        timeout: { type: 'number', description: 'Timeout in milliseconds' },
        cwd: { type: 'string', description: 'Working directory' }
      },
      required: ['command'],
      additionalProperties: false
    },
    async execute(args, context) {
      const command = String(args.command)
      const timeout = args.timeout ? Number(args.timeout) : 60_000
      const cwd = args.cwd ? String(args.cwd) : context.cwd

      try {
        const result = await execa(command, {
          shell: true,
          timeout,
          cwd,
          cancelSignal: context.signal
        })
        const output = [result.stdout, result.stderr].filter(Boolean).join('\n')
        return { content: output || 'Command completed with no output' }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return { content: message, isError: true }
      }
    }
  }
}
