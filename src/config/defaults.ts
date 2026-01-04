export const defaults = { CORETHINK_SEARCH_URL: 'https://duckduckgo.com/?q=' };export const DEFAULT_CONFIG = {
  baseUrl: 'https://api.corethink.ai/v1',
  model: 'meta-llama/llama-4-scout-17b-16e-instruct',
  theme: 'dark',
  showThinking: true,
  showPipeline: true,
  trustMode: false,
  readOnly: false,
  maxTokens: 4096,
  maxSteps: undefined,
  temperature: 0.7
} as const
