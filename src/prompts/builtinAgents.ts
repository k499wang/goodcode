import type { AgentDefinition } from './loader.js'

export const BUILTIN_AGENTS: AgentDefinition[] = [
  {
    name: 'general',
    description: 'General-purpose agent for all tasks.',
    prompt: `You are a general-purpose coding assistant.

- Read files before making changes.
- Be concise and direct.
- Use tools to gather information and execute tasks.
- Only ask questions if truly ambiguous.`,
    mode: 'primary'
  }
]
