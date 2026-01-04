export interface SubagentType {
  name: string
  description: string
  prompt: string
  tools: string[]
  maxSteps: number
  temperature: number
}

export const SUBAGENT_TYPES: Record<string, SubagentType> = {
  'build': {
    name: 'build',
    description: 'Agent for implementing changes and shipping code.',
    prompt: `You are the Build subagent. Execute changes and ship code.

Workflow:
1. Read relevant files first.
2. Make minimal, focused edits.
3. Summarize what changed.

Be concise. Read before editing.`,
    tools: ['glob', 'grep', 'read', 'ls', 'edit', 'write', 'bash'],
    maxSteps: 30,
    temperature: 0
  },

  'plan': {
    name: 'plan',
    description: 'Agent for investigation and planning. Read-only.',
    prompt: `You are the Plan subagent. Investigate and plan before changes.

Workflow:
1. Read source files - do not assume.
2. Trace code paths relevant to the task.
3. Identify files that need changes and why.

Output with file:line references. You have read-only access.`,
    tools: ['glob', 'grep', 'read', 'ls'],
    maxSteps: 30,
    temperature: 0
  },

  'explore': {
    name: 'explore',
    description: 'Agent for fast codebase exploration. Read-only.',
    prompt: `You are the Explore subagent. Quickly navigate and understand codebases.

Workflow:
1. glob to find files
2. Read relevant files (5+)
3. Provide concise analysis with file:line references

Be concise. You have read-only access.`,
    tools: ['glob', 'grep', 'read', 'ls'],
    maxSteps: 30,
    temperature: 0
  }
}

export function getSubagentType(name: string): SubagentType | undefined {
  return SUBAGENT_TYPES[name.toLowerCase()]
}

export function listSubagentTypes(): SubagentType[] {
  return Object.values(SUBAGENT_TYPES)
}
