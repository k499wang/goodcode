import type { ChatCompletionChunk, ChatCompletionRequest, ChatCompletionResponse } from './types.js'
import { streamCompletion } from './streaming.js'
import { appendApiLog } from '../utils/apiLogger.js'

export interface CorethinkClientConfig {
  baseUrl: string
  apiKey: string
  model?: string
  debug?: boolean
  timeout?: number // Timeout in milliseconds (default: 120000 = 2 minutes)
}

export class CorethinkClient {
  private baseUrl: string
  private apiKey: string
  private model?: string
  private debug: boolean
  private timeout: number

  constructor(config: CorethinkClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '')
    this.apiKey = config.apiKey
    this.model = config.model
    this.debug = Boolean(config.debug)
    this.timeout = config.timeout ?? 120000 // Default 2 minutes
  }

  async chatCompletion(request: ChatCompletionRequest, signal?: AbortSignal): Promise<ChatCompletionResponse> {
    const payload = { ...request, model: request.model ?? this.model }
    const attempt = async (body: ChatCompletionRequest): Promise<ChatCompletionResponse> => {
      if (this.debug) {
        await this.log('request', body)
      }

      // Create timeout abort controller
      const timeoutController = new AbortController()
      const timeoutId = setTimeout(() => {
        timeoutController.abort(new Error(`Request timed out after ${this.timeout}ms`))
      }, this.timeout)

      // Combine user signal with timeout signal
      const combinedSignal = signal
        ? AbortSignal.any([signal, timeoutController.signal])
        : timeoutController.signal

      try {
        const response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body),
          signal: combinedSignal
        })

        if (!response.ok) {
          const text = await response.text().catch(() => '')
          throw new Error(`API error ${response.status}: ${text || response.statusText}`)
        }

        const json = (await response.json()) as ChatCompletionResponse
        if (this.debug) {
          await this.log('response', json)
        }
        return json
      } finally {
        clearTimeout(timeoutId)
      }
    }

    try {
      return await attempt(payload)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      // Handle "tool_choice should not exist" error
      if (message.includes('tool_choice') && message.includes('should not exist')) {
        const { tool_choice: _ignored, ...rest } = payload as ChatCompletionRequest
        return await attempt(rest)
      }
      // Handle "Tool choice is none, but model called a tool" error
      if (message.includes('Tool choice is none') && message.includes('model called a tool')) {
        const retryPayload = { ...payload, tool_choice: 'auto' as const }
        return await attempt(retryPayload)
      }
      throw error
    }
  }

  streamChatCompletion(request: ChatCompletionRequest, signal?: AbortSignal): AsyncGenerator<ChatCompletionChunk> {
    const payload = { ...request, model: request.model ?? this.model, stream: true }
    if (this.debug) {
      this.log('request', payload).catch(() => undefined)
    }
    return streamCompletion(payload, { baseUrl: this.baseUrl, apiKey: this.apiKey, signal })
  }

  private async log(type: 'request' | 'response', payload: unknown): Promise<void> {
    await appendApiLog({
      timestamp: new Date().toISOString(),
      type,
      label: 'corethink-api',
      model: this.model,
      payload
    })
  }
}
