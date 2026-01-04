export type ChatItem =
  | {
      id: string
      type: 'message'
      role: 'system' | 'user' | 'assistant'
      content: string
    }
  | {
      id: string
      type: 'tool_call'
      name: string
      arguments: string
    }
  | {
      id: string
      type: 'tool_result'
      name: string
      content: string
      isError?: boolean
    }

export interface SelectorOverlay {
  type: 'model'
  models: string[]
  current?: string
}
