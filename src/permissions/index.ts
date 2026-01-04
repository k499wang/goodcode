import { randomUUID } from 'node:crypto'
import type { PermissionBroker } from './prompts.js'
import type { PermissionRisk } from './prompts.js'
import { toolRisk } from './rules.js'

export type PermissionMode = 'default' | 'trust' | 'read-only'

interface PermissionManagerOptions {
  mode: PermissionMode
  broker?: PermissionBroker
  autoApprove?: boolean
}

export class PermissionManager {
  private mode: PermissionMode
  private broker?: PermissionBroker
  private autoApprove: boolean

  constructor(options: PermissionManagerOptions) {
    this.mode = options.mode
    this.broker = options.broker
    this.autoApprove = Boolean(options.autoApprove)
  }

  setMode(mode: PermissionMode): void {
    this.mode = mode
  }

  getMode(): PermissionMode {
    return this.mode
  }

  async check(toolName: string, detail?: string, forcePrompt = false): Promise<boolean> {
    const risk = toolRisk(toolName)
    if (risk === 'safe' && !forcePrompt) return true
    if (this.mode === 'trust') return true
    if (this.mode === 'read-only') return false
    if (!this.broker) {
      return this.autoApprove
    }

    return this.broker.request({
      id: randomUUID(),
      toolName,
      risk: (forcePrompt ? 'write' : (risk as PermissionRisk)),
      detail
    })
  }
}
