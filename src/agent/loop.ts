import type { ChatCompletionChunk, ToolCall, ToolCallDelta } from '../api/types.js'

export interface StreamResult {
  content: string
  thinking: string
  toolCalls: ToolCall[]
}

function updateToolCalls(accumulator: Map<number, ToolCall>, delta: ToolCallDelta): void {
  const index = delta.index
  const existing = accumulator.get(index) ?? {
    id: delta.id ?? '',
    type: 'function',
    function: { name: '', arguments: '' }
  }

  if (delta.id) existing.id = delta.id
  if (delta.function?.name) existing.function.name = delta.function.name
  if (delta.function?.arguments) existing.function.arguments += delta.function.arguments

  accumulator.set(index, existing)
}

export async function collectStreamedResponse(
  stream: AsyncGenerator<ChatCompletionChunk>,
  onDelta: (contentDelta: string, thinkingDelta: string) => void,
  onToolDelta: (toolCall: ToolCall) => void
): Promise<StreamResult> {
  let content = ''
  let thinking = ''
  const toolCalls = new Map<number, ToolCall>()

  for await (const chunk of stream) {
    for (const choice of chunk.choices) {
      const delta = choice.delta
      if (delta.content) {
        content += delta.content
        onDelta(delta.content, '')
      }
      if (delta.reasoning) {
        thinking += delta.reasoning
        onDelta('', delta.reasoning)
      }
      if (delta.thinking) {
        thinking += delta.thinking
        onDelta('', delta.thinking)
      }
      if (delta.tool_calls) {
        for (const toolDelta of delta.tool_calls) {
          updateToolCalls(toolCalls, toolDelta)
          const updated = toolCalls.get(toolDelta.index)
          if (updated) onToolDelta(updated)
        }
      }
    }
  }

  const ordered = Array.from(toolCalls.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, call]) => call)

  return { content, thinking, toolCalls: ordered }
}
