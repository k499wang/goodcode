import fs from 'node:fs/promises'
import path from 'node:path'
import type { Tool } from '../types.js'

export function createWriteTool(): Tool {
  return {
    name: 'write',
    description: 'Create or overwrite a file',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to file' },
        content: { type: 'string', description: 'File contents' }
      },
      required: ['path', 'content'],
      additionalProperties: false
    },
    async execute(args, context) {
      const filePath = path.resolve(context.cwd, String(args.path))
      await fs.mkdir(path.dirname(filePath), { recursive: true })
      await fs.writeFile(filePath, String(args.content), 'utf8')
      return { content: `Wrote ${filePath}` }
    }
  }
}
