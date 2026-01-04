import { EventEmitter } from 'node:events'
import type { ChatCompletionRequest, ChatCompletionResponse, Message, ToolCall } from '../api/types.js'
import { CorethinkClient } from '../api/client.js'
import { Conversation } from './conversation.js'
import { ToolExecutor } from '../tools/executor.js'
import type { ToolRegistry } from '../tools/index.js'

// ============================================================================
// Types
// ============================================================================

export type AgentEvent =
  | { type: 'status'; message: string }
  | { type: 'assistant_start' }
  | { type: 'assistant_delta'; content: string }
  | { type: 'assistant_thinking'; content: string }
  | { type: 'assistant_end' }
  | { type: 'tool_call'; toolCall: ToolCall; index: number; total: number }
  | { type: 'tool_result'; toolCallId: string; name: string; content: string; isError?: boolean }
  | { type: 'error'; message: string; recoverable?: boolean }
  | { type: 'usage'; usage: UsageStats }

export interface UsageStats {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  totalCost?: number
}

export interface AgentOptions {
  client: CorethinkClient
  toolRegistry: ToolRegistry
  toolExecutor: ToolExecutor
  systemPrompt: string
  model?: string
  temperature?: number
  maxTokens?: number
  maxSteps?: number
  allowedTools?: string[]
  maxRetries?: number
  retryDelayMs?: number
  parallelToolCalls?: boolean
  maxContextTokens?: number // Max tokens before auto-compaction (default: 100000)
  compactionThreshold?: number // Trigger compaction at this % of max (default: 0.8)
}

// Rough token estimation as fallback (avg 4 chars per token for English)
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

function estimateMessageTokens(messages: Message[]): number {
  let total = 0
  for (const msg of messages) {
    total += estimateTokens(msg.content || '')
    if (msg.tool_calls) {
      for (const tc of msg.tool_calls) {
        total += estimateTokens(tc.function.name)
        total += estimateTokens(tc.function.arguments)
      }
    }
  }
  return total
}

// Reserve tokens for model output
const OUTPUT_TOKEN_RESERVE = 8000

export interface AgentState {
  running: boolean
  cancelled: boolean
  currentStep: number
  totalSteps: number
  usage: UsageStats
}

// Custom errors
export class AgentError extends Error {
  constructor(
    message: string,
    public readonly recoverable: boolean = false,
    public readonly cause?: Error
  ) {
    super(message)
    this.name = 'AgentError'
  }
}

export class AgentCancelledError extends AgentError {
  constructor() {
    super('Request cancelled', false)
    this.name = 'AgentCancelledError'
  }
}

export class AgentBusyError extends AgentError {
  constructor() {
    super('Agent is busy processing another request', false)
    this.name = 'AgentBusyError'
  }
}

// ============================================================================
// Agent Controller
// ============================================================================

export class AgentController extends EventEmitter {
  private client: CorethinkClient
  private toolRegistry: ToolRegistry
  private toolExecutor: ToolExecutor
  private conversation: Conversation
  private model?: string
  private temperature?: number
  private maxTokens?: number
  private maxSteps: number
  private allowedTools?: Set<string>
  private abortController?: AbortController
  private maxRetries: number
  private retryDelayMs: number
  private parallelToolCalls: boolean
  private maxContextTokens: number
  private compactionThreshold: number
  private compactionCallback?: (messages: Message[]) => Promise<string>

  // State
  private _running = false
  private _cancelled = false
  private _currentStep = 0
  private _usage: UsageStats = { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
  private _requestId = 0 // Tracks current request to ignore stale responses

  constructor(options: AgentOptions) {
    super()
    this.client = options.client
    this.toolRegistry = options.toolRegistry
    this.toolExecutor = options.toolExecutor
    this.conversation = new Conversation(options.systemPrompt)
    this.model = options.model
    this.temperature = options.temperature
    this.maxTokens = options.maxTokens
    this.maxSteps = options.maxSteps ?? 50
    this.allowedTools = options.allowedTools ? new Set(options.allowedTools) : undefined
    this.toolExecutor.setAllowedTools(options.allowedTools)
    this.maxRetries = options.maxRetries ?? 3
    this.retryDelayMs = options.retryDelayMs ?? 1000
    this.parallelToolCalls = options.parallelToolCalls ?? false
    this.maxContextTokens = options.maxContextTokens ?? 100000
    this.compactionThreshold = options.compactionThreshold ?? 0.8
  }

  /**
   * Set a callback function for context compaction.
   * The callback receives the current messages and should return a summary string.
   */
  setCompactionCallback(callback: (messages: Message[]) => Promise<string>): void {
    this.compactionCallback = callback
  }

  // ============================================================================
  // Public API
  // ============================================================================

  get state(): AgentState {
    return {
      running: this._running,
      cancelled: this._cancelled,
      currentStep: this._currentStep,
      totalSteps: this.maxSteps,
      usage: { ...this._usage }
    }
  }

  setSystemPrompt(prompt: string): void {
    this.conversation.setSystemPrompt(prompt)
  }

  setModel(model: string): void {
    this.model = model
  }

  setTemperature(temperature?: number): void {
    this.temperature = temperature
  }

  setMaxSteps(maxSteps?: number): void {
    this.maxSteps = maxSteps ?? 50
  }

  setAllowedTools(tools?: string[]): void {
    this.allowedTools = tools && tools.length > 0 ? new Set(tools) : undefined
    this.toolExecutor.setAllowedTools(tools)
  }

  reset(): void {
    this.conversation.reset()
    this._usage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
    this._currentStep = 0
  }

  getConversation(): Message[] {
    return this.conversation.list()
  }

  replaceConversationWithSummary(summary: string): void {
    this.conversation.replaceWithSummary(summary)
  }

  cancel(): void {
    this._cancelled = true
    this.abortController?.abort()
  }

  isRunning(): boolean {
    return this._running
  }

  async sendUserMessage(content: string): Promise<void> {
    // OpenCode pattern: block if busy, don't auto-cancel
    if (this._running) {
      const error = new AgentBusyError()
      this.emit('error', { type: 'error', message: error.message, recoverable: false })
      throw error
    }

    // Increment request ID to invalidate any stale responses
    this._requestId++
    const currentRequestId = this._requestId

    this._running = true
    this._cancelled = false
    this._currentStep = 0
    this.conversation.addMessage({ role: 'user', content })

    try {
      await this.runLoop(currentRequestId)
    } catch (error) {
      // Only emit events if this is still the current request
      if (this._requestId === currentRequestId) {
        if (error instanceof AgentCancelledError) {
          this.emit('status', { type: 'status', message: 'Request cancelled' })
        } else {
          const message = error instanceof Error ? error.message : String(error)
          const recoverable = error instanceof AgentError ? error.recoverable : false
          this.emit('error', { type: 'error', message, recoverable })
        }
      }
      throw error
    } finally {
      // Only update state if this is still the current request
      if (this._requestId === currentRequestId) {
        this._running = false
        this.emit('usage', { type: 'usage', usage: { ...this._usage } })
      }
    }
  }

  // ============================================================================
  // Core Loop
  // ============================================================================

  private async runLoop(requestId: number): Promise<void> {
    let consecutiveContinuations = 0
    const maxContinuations = 5
    let consecutiveErrors = 0
    const maxConsecutiveErrors = 3

    while (true) {
      // Check if this request is still current
      this.checkRequestValid(requestId)

      // Check cancellation
      this.checkCancelled()

      // Check step limit
      if (this._currentStep >= this.maxSteps) {
        this.emit('error', {
          type: 'error',
          message: `Max steps (${this.maxSteps}) reached. Send another message to continue.`,
          recoverable: true
        })
        break
      }

      this._currentStep++

      // Check if we need to compact context before making API call
      await this.checkAndCompact()

      this.emit('status', {
        type: 'status',
        message: 'Thinking...'
      })

      // Make API request with retry
      let response: ChatCompletionResponse
      try {
        response = await this.makeRequestWithRetry()
        this.checkRequestValid(requestId) // Verify request still valid after API call
        consecutiveErrors = 0 // Reset on success
      } catch (error) {
        consecutiveErrors++
        if (consecutiveErrors >= maxConsecutiveErrors) {
          throw new AgentError(
            `Failed after ${maxConsecutiveErrors} consecutive errors: ${error instanceof Error ? error.message : String(error)}`,
            false
          )
        }
        // Log error but continue
        this.emit('error', {
          type: 'error',
          message: `API error (attempt ${consecutiveErrors}/${maxConsecutiveErrors}): ${error instanceof Error ? error.message : String(error)}`,
          recoverable: true
        })
        continue
      }

      // Track usage
      this.trackUsage(response)

      // Process response
      const choice = response.choices[0]
      if (!choice) {
        throw new AgentError('No response choice returned from API', true)
      }

      const assistantContent = choice.message?.content ?? ''
      const toolCalls: ToolCall[] = choice.message?.tool_calls ?? []
      const finishReason = choice.finish_reason
      const thinking = choice.message?.thinking ?? choice.message?.reasoning ?? ''

      // Emit assistant response
      this.emit('assistant_start', { type: 'assistant_start' })

      // Emit thinking first if present
      if (thinking) {
        this.emit('assistant_thinking', { type: 'assistant_thinking', content: thinking })
      }

      // Then emit content
      if (assistantContent) {
        this.emit('assistant_delta', { type: 'assistant_delta', content: assistantContent })
      }

      // Add to conversation
      const assistantMessage: Message = {
        role: 'assistant',
        content: assistantContent,
        tool_calls: toolCalls.length > 0 ? toolCalls : undefined
      }
      this.conversation.addMessage(assistantMessage)
      this.emit('assistant_end', { type: 'assistant_end' })

      // Check request still valid before handling finish
      this.checkRequestValid(requestId)

      // Handle different finish reasons
      const loopAction = await this.handleFinishReason(
        finishReason,
        toolCalls,
        consecutiveContinuations,
        maxContinuations,
        requestId
      )

      switch (loopAction.action) {
        case 'break':
          return
        case 'continue':
          if (loopAction.incrementContinuations) {
            consecutiveContinuations++
          } else {
            consecutiveContinuations = 0
          }
          continue
        case 'error':
          throw new AgentError(loopAction.message, loopAction.recoverable)
      }
    }
  }

  // ============================================================================
  // Request Handling
  // ============================================================================

  private async makeRequestWithRetry(): Promise<ChatCompletionResponse> {
    this.abortController = new AbortController()
    const tools = this.getToolDefinitions()

    const request: ChatCompletionRequest = {
      model: this.model,
      messages: this.conversation.list(),
      tools: tools.length > 0 ? tools : undefined,
      tool_choice: tools.length > 0 ? 'auto' : undefined,
      temperature: this.temperature,
      max_tokens: this.maxTokens
    }

    let lastError: Error | undefined
    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      this.checkCancelled()

      try {
        return await this.client.chatCompletion(request, this.abortController.signal)
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error))

        // Don't retry on abort
        if (this._cancelled || this.abortController.signal.aborted) {
          throw new AgentCancelledError()
        }

        // Don't retry on non-retryable errors
        if (!this.isRetryableError(lastError)) {
          throw lastError
        }

        // Wait before retry with exponential backoff + jitter
        if (attempt < this.maxRetries - 1) {
          const delay = this.calculateRetryDelay(attempt)
          this.emit('status', {
            type: 'status',
            message: `Retrying... (${attempt + 1}/${this.maxRetries})`
          })
          await this.sleep(delay)
        }
      }
    }

    throw lastError ?? new Error('Request failed after retries')
  }

  private isRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase()
    // Retry on rate limits, timeouts, and server errors
    return (
      message.includes('429') ||
      message.includes('rate limit') ||
      message.includes('timeout') ||
      message.includes('500') ||
      message.includes('502') ||
      message.includes('503') ||
      message.includes('504') ||
      message.includes('network') ||
      message.includes('econnreset') ||
      message.includes('econnrefused')
    )
  }

  private calculateRetryDelay(attempt: number): number {
    // Exponential backoff with jitter
    const baseDelay = this.retryDelayMs * Math.pow(2, attempt)
    const jitter = Math.random() * 0.3 * baseDelay // 0-30% jitter
    return Math.min(baseDelay + jitter, 30000) // Max 30 seconds
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  // ============================================================================
  // Finish Reason Handling
  // ============================================================================

  private async handleFinishReason(
    finishReason: string | null | undefined,
    toolCalls: ToolCall[],
    consecutiveContinuations: number,
    maxContinuations: number,
    requestId: number
  ): Promise<
    | { action: 'break' }
    | { action: 'continue'; incrementContinuations?: boolean }
    | { action: 'error'; message: string; recoverable: boolean }
  > {
    // Handle truncated responses
    if (finishReason === 'length') {
      if (consecutiveContinuations >= maxContinuations) {
        return {
          action: 'error',
          message: 'Response too long - max continuations reached.',
          recoverable: true
        }
      }
      this.conversation.addMessage({
        role: 'user',
        content: 'Continue from where you left off. Do not repeat what you already said.'
      })
      return { action: 'continue', incrementContinuations: true }
    }

    // Handle tool calls
    if (toolCalls.length > 0) {
      await this.executeToolCalls(toolCalls, requestId)
      return { action: 'continue' }
    }

    // Normal completion
    if (finishReason === 'stop' || finishReason === null || finishReason === undefined) {
      return { action: 'break' }
    }

    // Edge case: tool_calls finish reason but no actual tool calls
    if (finishReason === 'tool_calls') {
      this.conversation.addMessage({
        role: 'user',
        content: 'You indicated you wanted to use a tool but none was specified. Please try again.'
      })
      return { action: 'continue' }
    }

    // Unknown finish reason - log as error but complete normally
    this.emit('error', {
      type: 'error',
      message: `Unexpected finish reason: ${finishReason}`,
      recoverable: true
    })
    return { action: 'break' }
  }

  // ============================================================================
  // Tool Execution
  // ============================================================================

  private async executeToolCalls(toolCalls: ToolCall[], requestId: number): Promise<void> {
    // Emit thinking status while processing tool calls
    this.emit('status', {
      type: 'status',
      message: 'Thinking...'
    })

    if (this.parallelToolCalls && toolCalls.length > 1) {
      await this.executeToolCallsParallel(toolCalls, requestId)
    } else {
      await this.executeToolCallsSequential(toolCalls, requestId)
    }
  }

  private async executeToolCallsSequential(toolCalls: ToolCall[], requestId: number): Promise<void> {
    for (let i = 0; i < toolCalls.length; i++) {
      this.checkRequestValid(requestId)
      this.checkCancelled()

      const toolCall = toolCalls[i]
      this.emit('tool_call', {
        type: 'tool_call',
        toolCall,
        index: i + 1,
        total: toolCalls.length
      })

      const result = await this.executeSingleToolCall(toolCall)

      this.emit('tool_result', {
        type: 'tool_result',
        toolCallId: toolCall.id,
        name: toolCall.function.name,
        content: result.content,
        isError: result.isError
      })

      this.conversation.addMessage({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: result.content
      })

      // If tool returned an error, continue thinking through it
      if (result.isError) {
        this.emit('status', {
          type: 'status',
          message: 'Thinking...'
        })
      }
    }
  }

  private async executeToolCallsParallel(toolCalls: ToolCall[], requestId: number): Promise<void> {
    // Check before starting
    this.checkRequestValid(requestId)

    // Emit all tool calls first
    toolCalls.forEach((toolCall, i) => {
      this.emit('tool_call', {
        type: 'tool_call',
        toolCall,
        index: i + 1,
        total: toolCalls.length
      })
    })

    // Execute in parallel
    const results = await Promise.all(
      toolCalls.map((toolCall) => this.executeSingleToolCall(toolCall))
    )

    // Check after execution
    this.checkRequestValid(requestId)

    // Emit results and add to conversation
    for (let i = 0; i < toolCalls.length; i++) {
      const toolCall = toolCalls[i]
      const result = results[i]

      this.emit('tool_result', {
        type: 'tool_result',
        toolCallId: toolCall.id,
        name: toolCall.function.name,
        content: result.content,
        isError: result.isError
      })

      this.conversation.addMessage({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: result.content
      })
    }
  }

  private async executeSingleToolCall(
    toolCall: ToolCall
  ): Promise<{ content: string; isError?: boolean }> {
    try {
      return await this.toolExecutor.executeToolCall(toolCall, this.abortController?.signal)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return { content: `Tool execution error: ${message}`, isError: true }
    }
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private getToolDefinitions() {
    const tools = this.toolRegistry.definitions()
    if (!this.allowedTools) return tools
    return tools.filter((tool) => this.allowedTools?.has(tool.function.name))
  }

  private checkCancelled(): void {
    if (this._cancelled) {
      throw new AgentCancelledError()
    }
  }

  private checkRequestValid(requestId: number): void {
    if (this._requestId !== requestId) {
      throw new AgentCancelledError() // Request was superseded by a new one
    }
  }

  private trackUsage(response: ChatCompletionResponse): void {
    if (response.usage) {
      this._usage.promptTokens += response.usage.prompt_tokens
      this._usage.completionTokens += response.usage.completion_tokens
      this._usage.totalTokens += response.usage.total_tokens

      // Update conversation with actual prompt token count for compaction decisions
      this.conversation.setLastPromptTokens(response.usage.prompt_tokens)
    }
  }

  // ============================================================================
  // Context Compaction
  // ============================================================================

  /**
   * Check if context needs compaction and perform it if necessary.
   * Uses actual token count from last API response when available,
   * falls back to estimation for first request.
   * Returns true if compaction was performed.
   */
  private async checkAndCompact(): Promise<boolean> {
    const messages = this.conversation.list()

    // Use actual token count if available, otherwise estimate
    const lastPromptTokens = this.conversation.lastPromptTokens
    const currentTokens = lastPromptTokens > 0
      ? lastPromptTokens
      : estimateMessageTokens(messages)

    // Calculate usable context (total - reserve for output)
    const usableContext = this.maxContextTokens - OUTPUT_TOKEN_RESERVE
    const threshold = usableContext * this.compactionThreshold

    if (currentTokens < threshold) {
      return false
    }

    const tokenSource = lastPromptTokens > 0 ? 'actual' : 'estimated'
    this.emit('status', {
      type: 'status',
      message: `Context too large (${currentTokens} ${tokenSource} tokens, threshold: ${Math.round(threshold)}). Compacting...`
    })

    // If no compaction callback, use simple truncation
    if (!this.compactionCallback) {
      this.truncateOldMessages()
      return true
    }

    // Use the compaction callback to generate a summary
    try {
      const summary = await this.compactionCallback(messages)
      this.conversation.replaceWithSummary(summary)

      const compactionNum = this.conversation.compactionCount
      this.emit('status', {
        type: 'status',
        message: `Context compacted successfully (compaction #${compactionNum}).`
      })
      return true
    } catch (error) {
      // Fall back to truncation if summarization fails
      this.emit('error', {
        type: 'error',
        message: `Compaction failed, truncating instead: ${error instanceof Error ? error.message : String(error)}`,
        recoverable: true
      })
      this.truncateOldMessages()
      return true
    }
  }

  /**
   * Simple truncation: keep system prompt + last N messages
   */
  private truncateOldMessages(): void {
    const messages = this.conversation.list()
    const systemPrompt = messages.find((m) => m.role === 'system')?.content || ''

    // Keep system prompt + last 10 messages
    const recentMessages = messages.filter((m) => m.role !== 'system').slice(-10)

    // Reset and rebuild
    this.conversation.replaceWithSummary(
      '[Previous conversation truncated due to length]\n\nRecent context preserved.'
    )

    // Add back recent messages after the summary placeholder
    for (const msg of recentMessages) {
      this.conversation.addMessage(msg)
    }
  }
}
