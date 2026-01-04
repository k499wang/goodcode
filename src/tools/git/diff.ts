import { execa } from 'execa'
import type { Tool } from '../types.js'

export function createGitDiffTool(): Tool {
  return {
    name: 'git_diff',
    description: 'Show git diff',
    parameters: {
      type: 'object',
      properties: {
        staged: { type: 'boolean', description: 'Show staged diff' },
        file: { type: 'string', description: 'Optional file path' }
      },
      additionalProperties: false
    },
    async execute(args, context) {
      const staged = Boolean(args.staged)
      const file = args.file ? String(args.file) : undefined
      const cmd = ['diff']
      if (staged) cmd.push('--staged')
      if (file) cmd.push(file)

      try {
        const result = await execa('git', cmd, {
          cwd: context.cwd,
          cancelSignal: context.signal
        })
        return { content: result.stdout }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return { content: message, isError: true }
      }
    }
  }
}
