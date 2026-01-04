import type { ResolvedConfig } from '../config/index.js'
import type { AgentDefinition } from '../prompts/loader.js'

export type CommandOutcome =
  | { type: 'noop' }
  | { type: 'message'; content: string }
  | { type: 'clear' }
  | { type: 'exit' }
  | { type: 'set-model'; model: string }
  | {
      type: 'set-agent'
      agent: string
      systemPrompt: string
      model?: string
      temperature?: number
      maxSteps?: number
      allowedTools?: string[]
    }
  | { type: 'toggle-trust'; trustMode: boolean }
  | { type: 'show-model-selector'; models: string[]; current?: string }
  | { type: 'show-rules'; content: string }

export interface CommandContext {
  config: ResolvedConfig
  models: string[]
  agents: AgentDefinition[]
  buildSystemPrompt: (agentName?: string) => string
  resolveAgentSettings: (
    agentName?: string
  ) => { model?: string; temperature?: number; maxSteps?: number; allowedTools?: string[] } | undefined
}

export type CommandHandler = (input: string) => Promise<CommandOutcome>
