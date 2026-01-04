import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { randomUUID } from 'node:crypto'
import type { AgentController, AgentEvent, UsageStats } from '../../agent/index.js'
import type { ChatItem } from '../types.js'

interface AgentState {
  items: ChatItem[]
  thinking: string
  status?: string
  isStreaming: boolean
  isBusy: boolean
  usage?: UsageStats
}

export function useAgent(agent: AgentController) {
  const [state, setState] = useState<AgentState>({
    items: [],
    thinking: '',
    status: undefined,
    isStreaming: false,
    isBusy: agent.isRunning(),
    usage: undefined
  })
  const activeAssistantId = useRef<string | null>(null)
  const activeAssistantCreated = useRef(false)

  const appendItem = useCallback((item: ChatItem) => {
    setState((prev) => ({ ...prev, items: [...prev.items, item] }))
  }, [])

  const updateAssistant = useCallback((contentDelta: string) => {
    setState((prev) => {
      const id = activeAssistantId.current
      if (!id) return prev
      const items = prev.items.map((item) => {
        if (item.type === 'message' && item.id === id) {
          return { ...item, content: item.content + contentDelta }
        }
        return item
      })
      return { ...prev, items }
    })
  }, [])

  useEffect(() => {
    const onStatus = (event: AgentEvent) => {
      if (event.type !== 'status') return
      setState((prev) => ({ ...prev, status: event.message, isBusy: true }))
    }

    const onAssistantStart = () => {
      const id = randomUUID()
      activeAssistantId.current = id
      activeAssistantCreated.current = false
      setState((prev) => ({ ...prev, isStreaming: true, isBusy: true, thinking: '' }))
    }

    const onAssistantDelta = (event: AgentEvent) => {
      if (event.type !== 'assistant_delta') return
      const id = activeAssistantId.current
      if (!id) return
      if (!activeAssistantCreated.current) {
        appendItem({ id, type: 'message', role: 'assistant', content: event.content })
        activeAssistantCreated.current = true
        return
      }
      updateAssistant(event.content)
    }

    const onAssistantThinking = (event: AgentEvent) => {
      if (event.type !== 'assistant_thinking') return
      setState((prev) => ({ ...prev, thinking: prev.thinking + event.content }))
    }

    const onAssistantEnd = () => {
      activeAssistantId.current = null
      activeAssistantCreated.current = false
      setState((prev) => ({ ...prev, isStreaming: false }))
    }

    const onToolCall = (event: AgentEvent) => {
      if (event.type !== 'tool_call') return
      appendItem({
        id: event.toolCall.id,
        type: 'tool_call',
        name: event.toolCall.function.name,
        arguments: event.toolCall.function.arguments
      })
    }

    const onToolResult = (event: AgentEvent) => {
      if (event.type !== 'tool_result') return
      appendItem({
        id: event.toolCallId,
        type: 'tool_result',
        name: event.name,
        content: event.content,
        isError: event.isError
      })
    }

    const onError = (event: AgentEvent) => {
      if (event.type !== 'error') return
      const prefix = event.recoverable ? 'Warning' : 'Error'
      appendItem({ id: randomUUID(), type: 'message', role: 'system', content: `${prefix}: ${event.message}` })
      if (!event.recoverable) {
        setState((prev) => ({ ...prev, isStreaming: false }))
      }
    }

    const onUsage = (event: AgentEvent) => {
      if (event.type !== 'usage') return
      setState((prev) => ({ ...prev, usage: event.usage, isBusy: false }))
    }

    agent.on('status', onStatus)
    agent.on('assistant_start', onAssistantStart)
    agent.on('assistant_delta', onAssistantDelta)
    agent.on('assistant_thinking', onAssistantThinking)
    agent.on('assistant_end', onAssistantEnd)
    agent.on('tool_call', onToolCall)
    agent.on('tool_result', onToolResult)
    agent.on('error', onError)
    agent.on('usage', onUsage)

    return () => {
      agent.off('status', onStatus)
      agent.off('assistant_start', onAssistantStart)
      agent.off('assistant_delta', onAssistantDelta)
      agent.off('assistant_thinking', onAssistantThinking)
      agent.off('assistant_end', onAssistantEnd)
      agent.off('tool_call', onToolCall)
      agent.off('tool_result', onToolResult)
      agent.off('error', onError)
      agent.off('usage', onUsage)
    }
  }, [agent, appendItem, updateAssistant])

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim()) return
      setState((prev) => ({ ...prev, isBusy: true }))
      appendItem({ id: randomUUID(), type: 'message', role: 'user', content: text })
      try {
        await agent.sendUserMessage(text)
      } catch {
        // Error already emitted via event, just catch to prevent unhandled rejection
      }
    },
    [agent, appendItem]
  )

  const appendSystemMessage = useCallback(
    (content: string) => {
      appendItem({ id: randomUUID(), type: 'message', role: 'system', content })
    },
    [appendItem]
  )

  const clear = useCallback(() => {
    agent.reset()
    setState({
      items: [],
      thinking: '',
      status: undefined,
      isStreaming: false,
      isBusy: agent.isRunning(),
      usage: undefined
    })
  }, [agent])

  const cancel = useCallback(() => {
    agent.cancel()
  }, [agent])

  return useMemo(
    () => ({ ...state, sendMessage, clear, cancel, appendSystemMessage }),
    [state, sendMessage, clear, cancel, appendSystemMessage]
  )
}
