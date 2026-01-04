import fs from 'node:fs/promises'
import path from 'node:path'
import { globby } from 'globby'
import type { Tool } from '../types.js'

export function createGrepTool(): Tool {
  return {
    name: 'grep',
    description: 'Search file contents for a pattern',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Search pattern' },
        path: { type: 'string', description: 'Base path' },
        options: {
          type: 'object',
          properties: {
            regex: { type: 'boolean', description: 'Treat pattern as regex' },
            caseSensitive: { type: 'boolean', description: 'Case sensitive search' },
            maxResults: { type: 'number', description: 'Max matches to return' }
          },
          additionalProperties: false
        }
      },
      required: ['pattern'],
      additionalProperties: false
    },
    async execute(args, context) {
      const pattern = String(args.pattern)
      const cwd = args.path ? String(args.path) : context.cwd
      const options = (args.options ?? {}) as Record<string, unknown>
      const regex = Boolean(options.regex)
      const caseSensitive = Boolean(options.caseSensitive)
      const maxResults = options.maxResults ? Number(options.maxResults) : 200

      const files = await globby('**/*', {
        cwd,
        dot: true,
        gitignore: true,
        onlyFiles: true,
        ignore: ['**/node_modules/**', '**/.git/**']
      })

      const matches: string[] = []
      let matcher: RegExp | null = null
      if (regex) {
        try {
          matcher = new RegExp(pattern, caseSensitive ? '' : 'i')
        } catch (error) {
          return { content: `Invalid regex: ${String(error)}`, isError: true }
        }
      }

      for (const file of files) {
        if (matches.length >= maxResults) break
        const fullPath = path.join(cwd, file)
        let content: string
        try {
          content = await fs.readFile(fullPath, 'utf8')
        } catch {
          continue
        }
        const lines = content.split(/\r?\n/)
        for (let i = 0; i < lines.length; i += 1) {
          const line = lines[i]
          const hit = matcher
            ? matcher.test(line)
            : (caseSensitive ? line.includes(pattern) : line.toLowerCase().includes(pattern.toLowerCase()))
          if (hit) {
            matches.push(`${file}:${i + 1}: ${line}`)
            if (matches.length >= maxResults) break
          }
        }
      }

      return { content: matches.join('\n') }
    }
  }
}
