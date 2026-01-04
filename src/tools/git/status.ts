import { execa } from 'execa'
import type { Tool } from '../types.js'

export function createGitStatusTool(): Tool {
  return {
    name: 'git_status',
    description: 'Get git status',
    parameters: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    async execute(_args, context) {
      try {
        const result = await execa('git', ['status', '--porcelain=2', '-b'], {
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
