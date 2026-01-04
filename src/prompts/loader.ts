import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import YAML from 'yaml'
import { BUILTIN_AGENTS } from './builtinAgents.js'

export interface AgentDefinition {
  name: string
  description?: string
  prompt: string
  mode?: 'primary' | 'subagent' | 'all'
  model?: string
  temperature?: number
  maxSteps?: number
  tools?: Record<string, boolean>
}

const PROJECT_INSTRUCTION_FILES = ['CORETHINK.md']

export async function loadProjectInstructions(cwd: string): Promise<string | undefined> {
  for (const fileName of PROJECT_INSTRUCTION_FILES) {
    const filePath = path.join(cwd, fileName)
    try {
      return await fs.readFile(filePath, 'utf8')
    } catch {
      continue
    }
  }
  return undefined
}

export async function loadGlobalRules(): Promise<string | undefined> {
  const xdg = process.env.XDG_CONFIG_HOME
  const xdgPath = xdg && xdg.length > 0 ? path.join(xdg, 'corethink', 'rules.md') : undefined
  const fallback = path.join(os.homedir(), '.corethink', 'rules.md')

  if (xdgPath) {
    try {
      return await fs.readFile(xdgPath, 'utf8')
    } catch {
      // fall through
    }
  }

  try {
    return await fs.readFile(fallback, 'utf8')
  } catch {
    return undefined
  }
}

async function readAgentDir(dir: string): Promise<AgentDefinition[]> {
  try {
    const entries = await fs.readdir(dir)
    const agents: AgentDefinition[] = []
    for (const entry of entries) {
      if (!entry.endsWith('.yaml') && !entry.endsWith('.yml')) continue
      try {
        const raw = await fs.readFile(path.join(dir, entry), 'utf8')
        const parsed = YAML.parse(raw) as AgentDefinition
        if (parsed?.name && parsed?.prompt) {
          agents.push(parsed)
        }
      } catch {
        continue
      }
    }
    return agents
  } catch {
    return []
  }
}

export async function loadAgents(cwd: string): Promise<AgentDefinition[]> {
  const localDir = path.join(cwd, '.corethink', 'agents')
  const globalDir = path.join(os.homedir(), '.corethink', 'agents')
  const [localAgents, globalAgents] = await Promise.all([readAgentDir(localDir), readAgentDir(globalDir)])
  const merged = [...localAgents, ...globalAgents, ...BUILTIN_AGENTS]
  const seen = new Set<string>()
  return merged.filter((agent) => {
    if (seen.has(agent.name)) return false
    seen.add(agent.name)
    return true
  })
}

export function findAgent(agents: AgentDefinition[], name?: string): AgentDefinition | undefined {
  if (!name) return undefined
  return agents.find((agent) => agent.name === name)
}

export { loadProjectInstructions as loadProjectRules }
