import type { Tool } from '../types.js'

function buildSearchUrl(baseUrl: string, query: string): string {
  if (baseUrl.includes('{query}')) {
    return baseUrl.replace('{query}', encodeURIComponent(query))
  }
  const separator = baseUrl.includes('?') ? '&' : '?'
  return `${baseUrl}${separator}q=${encodeURIComponent(query)}`
}

export function createWebSearchTool(): Tool {
  return {
    name: 'web_search',
    description: 'Search the web via a configured search endpoint',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' }
      },
      required: ['query'],
      additionalProperties: false
    },
    async execute(args, context) {
      const query = String(args.query)
      const baseUrl = process.env.CORETHINK_SEARCH_URL
      if (!baseUrl) {
        return { content: 'Search provider not configured. Set CORETHINK_SEARCH_URL.', isError: true }
      }

      const url = buildSearchUrl(baseUrl, query)
      const response = await fetch(url, { signal: context.signal })
      if (!response.ok) {
        return { content: `Search failed: ${response.status} ${response.statusText}`, isError: true }
      }
      const text = await response.text()
      return { content: text }
    }
  }
}
