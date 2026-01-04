import { globby } from 'globby'
import type { Tool } from '../types.js'

export function createGlobTool(): Tool {
  return {
    name: 'glob',
    description: 'Find files by pattern',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Glob pattern' },
        path: { type: 'string', description: 'Base path' }
      },
      required: ['pattern'],
      additionalProperties: false
    },
    async execute(args, context) {
      const pattern = String(args.pattern)
      const cwd = args.path ? String(args.path) : context.cwd
      const files = await globby(pattern, { cwd, dot: true, onlyFiles: true })
      return { content: files.join('\n') }
    }
  }
}
