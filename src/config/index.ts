import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { DEFAULT_CONFIG } from './defaults.js'
import { configSchema, type FileConfig } from './schema.js'

export interface ConfigOverrides {
  baseUrl?: string
  apiKey?: string
  model?: string
  maxTokens?: number
  maxSteps?: number
  temperature?: number
  trustMode?: boolean
  readOnly?: boolean
  systemPrompt?: string
  systemPromptFile?: string
  agent?: string
  disableProjectRules?: boolean
  disableGlobalRules?: boolean
  cwd?: string
  debug?: boolean
}

export interface ResolvedConfig {
  baseUrl: string
  apiKey?: string
  model: string
  theme: 'dark' | 'light'
  showThinking: boolean
  showPipeline: boolean
  trustMode: boolean
  readOnly: boolean
  maxTokens: number
  maxSteps?: number
  temperature: number
  systemPrompt?: string
  agent?: string
  projectRulesEnabled: boolean
  globalRulesEnabled: boolean
  cwd: string
  debug: boolean
  configPath: string
}

export function getDefaultConfigPath(): string {
  const envPath = process.env.CORETHINK_CONFIG_PATH
  if (envPath && envPath.length > 0) {
    return envPath
  }

  const xdg = process.env.XDG_CONFIG_HOME
  if (xdg && xdg.length > 0) {
    return path.join(xdg, 'corethink', 'config.json')
  }

  return path.join(os.homedir(), '.corethink', 'config.json')
}

async function readConfigFile(configPath: string): Promise<FileConfig> {
  try {
    const raw = await fs.readFile(configPath, 'utf8')
    const json = JSON.parse(raw)
    return configSchema.parse(json)
  } catch (error) {
    if (error instanceof Error && 'code' in error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'ENOENT') {
        return {}
      }
    }
    throw error
  }
}

function parseBoolean(value?: string): boolean | undefined {
  if (value === undefined) return undefined
  if (value === 'true') return true
  if (value === 'false') return false
  return undefined
}

function parseNumber(value?: string): number | undefined {
  if (value === undefined) return undefined
  const num = Number(value)
  if (Number.isFinite(num)) return num
  return undefined
}

export async function loadConfig(overrides: ConfigOverrides = {}): Promise<ResolvedConfig> {
  const configPath = getDefaultConfigPath()
  const fileConfig = await readConfigFile(configPath)

  const envConfig: FileConfig = {
    baseUrl: process.env.CORETHINK_BASE_URL,
    model: process.env.CORETHINK_MODEL,
    trustMode: parseBoolean(process.env.CORETHINK_TRUST_MODE),
    readOnly: parseBoolean(process.env.CORETHINK_READ_ONLY),
    maxTokens: parseNumber(process.env.CORETHINK_MAX_TOKENS),
    maxSteps: parseNumber(process.env.CORETHINK_MAX_STEPS),
    temperature: parseNumber(process.env.CORETHINK_TEMPERATURE)
  }

  let systemPrompt: string | undefined = overrides.systemPrompt
  if (!systemPrompt && overrides.systemPromptFile) {
    systemPrompt = await fs.readFile(overrides.systemPromptFile, 'utf8')
  }

  const merged = {
    ...DEFAULT_CONFIG,
    ...fileConfig,
    ...envConfig,
    baseUrl: overrides.baseUrl ?? envConfig.baseUrl ?? fileConfig.baseUrl ?? DEFAULT_CONFIG.baseUrl,
    model: overrides.model ?? envConfig.model ?? fileConfig.model ?? DEFAULT_CONFIG.model,
    trustMode: overrides.trustMode ?? envConfig.trustMode ?? fileConfig.trustMode ?? DEFAULT_CONFIG.trustMode,
    readOnly: overrides.readOnly ?? envConfig.readOnly ?? fileConfig.readOnly ?? DEFAULT_CONFIG.readOnly,
    maxTokens: overrides.maxTokens ?? envConfig.maxTokens ?? fileConfig.maxTokens ?? DEFAULT_CONFIG.maxTokens,
    maxSteps: overrides.maxSteps ?? envConfig.maxSteps ?? fileConfig.maxSteps ?? DEFAULT_CONFIG.maxSteps,
    temperature: overrides.temperature ?? envConfig.temperature ?? fileConfig.temperature ?? DEFAULT_CONFIG.temperature
  }

  return {
    baseUrl: merged.baseUrl,
    apiKey: overrides.apiKey ?? process.env.CORETHINK_API_KEY,
    model: merged.model,
    theme: merged.theme,
    showThinking: merged.showThinking,
    showPipeline: merged.showPipeline,
    trustMode: merged.trustMode,
    readOnly: merged.readOnly,
    maxTokens: merged.maxTokens,
    maxSteps: merged.maxSteps,
    temperature: merged.temperature,
    systemPrompt,
    agent: overrides.agent,
    projectRulesEnabled: !overrides.disableProjectRules,
    globalRulesEnabled: !overrides.disableGlobalRules,
    cwd: overrides.cwd ?? process.cwd(),
    debug: overrides.debug ?? false,
    configPath
  }
}
