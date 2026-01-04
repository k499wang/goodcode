import type { CommandContext, CommandOutcome } from './types.js'

export function agentCommand(arg: string | undefined, context: CommandContext): CommandOutcome {
  if (!arg) {
    const lines = context.agents.map((agent) => {
      const mode = agent.mode ? ` (${agent.mode})` : ''
      const description = agent.description ? ` - ${agent.description}` : ''
      return `${agent.name}${mode}${description}`
    })
    return { type: 'message', content: `Agents:\n${lines.join('\n')}` }
  }
  const match = context.agents.find((agent) => agent.name === arg)
  if (!match) {
    return { type: 'message', content: `Unknown agent: ${arg}` }
  }
  const settings = context.resolveAgentSettings(arg)
  return {
    type: 'set-agent',
    agent: arg,
    systemPrompt: context.buildSystemPrompt(arg),
    model: settings?.model,
    temperature: settings?.temperature,
    maxSteps: settings?.maxSteps,
    allowedTools: settings?.allowedTools
  }
}
