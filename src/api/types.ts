export type Role = 'system' | 'user' | 'assistant' | 'tool'

export interface Message {
  role: Role
  content: string
  name?: string
  tool_call_id?: string
  tool_calls?: ToolCall[]
}

export interface JsonSchema {
  type: string
  description?: string
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  enum?: string[]
  additionalProperties?: boolean
}

export interface ToolDefinition {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: JsonSchema
  }
}

export interface ToolCall {
  id: string
  type: 'function'
  function: {
    name: string
    arguments: string
  }
}

export type ToolChoice =
  | 'auto'
  | 'none'
  | {
      type: 'function'
      function: {
        name: string
      }
    }

export interface ChatCompletionRequest {
  model?: string
  messages: Message[]
  tools?: ToolDefinition[]
  tool_choice?: ToolChoice
  stream?: boolean
  temperature?: number
  max_tokens?: number
}

export interface ChatCompletionResponse {
  id: string
  choices: Array<{
    index: number
    message: {
      role: 'assistant'
      content?: string | null
      tool_calls?: ToolCall[]
      reasoning?: string | null
      thinking?: string | null
    }
    finish_reason?: string | null
  }>
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
}

export interface ToolCallDelta {
  index: number
  id?: string
  type?: 'function'
  function?: {
    name?: string
    arguments?: string
  }
}

export interface ChatCompletionChunk {
  id: string
  choices: Array<{
    index: number
    delta: {
      role?: 'assistant'
      content?: string
      tool_calls?: ToolCallDelta[]
      reasoning?: string
      thinking?: string
    }
    finish_reason?: string | null
  }>
}
