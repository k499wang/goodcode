import type { ChatCompletionChunk, ChatCompletionRequest } from './types.js'

export interface StreamOptions {
  baseUrl: string
  apiKey: string
  signal?: AbortSignal
}

export async function* streamCompletion(
  request: ChatCompletionRequest,
  options: StreamOptions
): AsyncGenerator<ChatCompletionChunk> {
  const send = async (payload: ChatCompletionRequest) => {
    const response = await fetch(`${options.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ...payload, stream: true }),
      signal: options.signal
    })
    return response
  }

  let response = await send(request)
  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => '')
    // Handle "tool_choice should not exist" error
    if (text.includes('tool_choice') && text.includes('should not exist')) {
      const { tool_choice: _ignored, ...rest } = request as ChatCompletionRequest
      response = await send(rest)
    // Handle "Tool choice is none, but model called a tool" error
    } else if (text.includes('Tool choice is none') && text.includes('model called a tool')) {
      const retryPayload = { ...request, tool_choice: 'auto' as const }
      response = await send(retryPayload)
    } else {
      throw new Error(`API error ${response.status}: ${text || response.statusText}`)
    }
  }

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => '')
    throw new Error(`API error ${response.status}: ${text || response.statusText}`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let boundary = buffer.indexOf('\n\n')
    while (boundary !== -1) {
      const rawEvent = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)

      for (const line of rawEvent.split(/\r?\n/)) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (!data) continue
        if (data === '[DONE]') return
        const parsed = JSON.parse(data) as ChatCompletionChunk
        yield parsed
      }

      boundary = buffer.indexOf('\n\n')
    }
  }
}
