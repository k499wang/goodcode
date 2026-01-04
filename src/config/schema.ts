import { z } from 'zod'

export const configSchema = z.object({
  baseUrl: z.string().url().optional(),
  model: z.string().optional(),
  theme: z.enum(['dark', 'light']).optional(),
  showThinking: z.boolean().optional(),
  showPipeline: z.boolean().optional(),
  trustMode: z.boolean().optional(),
  readOnly: z.boolean().optional(),
  maxTokens: z.number().int().positive().optional(),
  maxSteps: z.number().int().positive().optional(),
  temperature: z.number().min(0).max(2).optional()
})

export type FileConfig = z.infer<typeof configSchema>
