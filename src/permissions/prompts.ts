import { EventEmitter } from 'node:events'

export type PermissionRisk = 'write' | 'exec' | 'net' | 'vcs'

export interface PermissionRequest {
  id: string
  toolName: string
  risk: PermissionRisk
  detail?: string
}

export type PermissionHandler = (request: PermissionRequest, resolve: (approved: boolean) => void) => void

export class PermissionBroker extends EventEmitter {
  request(request: PermissionRequest): Promise<boolean> {
    return new Promise((resolve) => {
      this.emit('request', request, resolve)
    })
  }

  onRequest(handler: PermissionHandler): () => void {
    this.on('request', handler)
    return () => this.off('request', handler)
  }
}
