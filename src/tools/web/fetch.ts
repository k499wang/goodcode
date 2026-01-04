import type { Tool } from '../types.js'

export function createWebFetchTool(): Tool {
  return {
    name: 'web_fetch',
    description: 'Fetch URL content',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'URL to fetch' },
        prompt: { type: 'string', description: 'Optional extraction instructions' }
      },
      required: ['url'],
      additionalProperties: false
    },
    async execute(args, context) {
      const url = String(args.url)
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) {
        return { content: `Fetch failed: ${response.status} ${response.statusText}`, isError: true }
      }
      const text = await response.text()
      const maxLength = 50_000
      const trimmed = text.length > maxLength ? `${text.slice(0, maxLength)}\n...[truncated]` : text
      return { content: trimmed }
    }
  }
}
