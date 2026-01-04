export const MODELS = [
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
  'deepseek/deepseek-r1-0528',
  'llama-3.1-8b-instant'
] as const

export type ModelType = typeof MODELS[number]
