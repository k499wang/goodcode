import { execa } from 'execa'
import type { Tool } from '../types.js'

export function createGitCommitTool(): Tool {
  return {
    name: 'git_commit',
    description: 'Create a git commit',
    parameters: {
      type: 'object',
      properties: {
        message: { type: 'string', description: 'Commit message' },
        files: { type: 'array', items: { type: 'string' }, description: 'Files to add before commit' },
        amend: { type: 'boolean', description: 'Amend the last commit' },
        signoff: { type: 'boolean', description: 'Add Signed-off-by line' }
      },
      required: ['message'],
      additionalProperties: false
    },
    async execute(args, context) {
      const message = String(args.message)
      const files = Array.isArray(args.files) ? args.files.map(String) : undefined
      const amend = Boolean(args.amend)
      const signoff = Boolean(args.signoff)

      try {
        if (files && files.length > 0) {
          await execa('git', ['add', '--', ...files], { cwd: context.cwd, cancelSignal: context.signal })
        }
        const cmd = ['commit', '-m', message]
        if (amend) cmd.push('--amend')
        if (signoff) cmd.push('--signoff')
        const result = await execa('git', cmd, { cwd: context.cwd, cancelSignal: context.signal })
        return { content: result.stdout }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return { content: message, isError: true }
      }
    }
  }
}
