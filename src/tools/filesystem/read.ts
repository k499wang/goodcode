import fs from 'node:fs/promises'
import path from 'node:path'
import type { Tool } from '../types.js'

export function createReadTool(): Tool {
  return {
    name: 'read',
    description: 'Read file contents',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to file' },
        offset: { type: 'number', description: 'Byte offset' },
        limit: { type: 'number', description: 'Max bytes to read' }
      },
      required: ['path'],
      additionalProperties: false
    },
    async execute(args, context) {
      const filePath = path.resolve(context.cwd, String(args.path))
      const offset = args.offset !== undefined ? Number(args.offset) : 0
      const limit = args.limit !== undefined ? Number(args.limit) : undefined
      const data = await fs.readFile(filePath)
      const slice = limit !== undefined ? data.slice(offset, offset + limit) : data.slice(offset)
      return { content: slice.toString('utf8') }
    }
  }
}
