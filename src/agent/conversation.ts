import type { Message } from '../api/types.js'

// Marker for compacted/summary messages
export const SUMMARY_MARKER = '[CONVERSATION_COMPACTED]'

export class Conversation {
  private messages: Message[]
  private systemPrompt: string
  private _lastPromptTokens: number = 0
  private _compactionCount: number = 0

  constructor(systemPrompt: string) {
    this.systemPrompt = systemPrompt
    this.messages = [{ role: 'system', content: systemPrompt }]
  }

  setSystemPrompt(systemPrompt: string): void {
    this.systemPrompt = systemPrompt
    this.messages = [{ role: 'system', content: systemPrompt }, ...this.messages.filter((m) => m.role !== 'system')]
  }

  reset(): void {
    this.messages = [{ role: 'system', content: this.systemPrompt }]
    this._lastPromptTokens = 0
    this._compactionCount = 0
  }

  addMessage(message: Message): void {
    this.messages.push(message)
  }

  list(): Message[] {
    return [...this.messages]
  }

  /**
   * Update the last known prompt token count from API response.
   */
  setLastPromptTokens(tokens: number): void {
    this._lastPromptTokens = tokens
  }

  /**
   * Get the last known prompt token count.
   */
  get lastPromptTokens(): number {
    return this._lastPromptTokens
  }

  /**
   * Get the number of times the conversation has been compacted.
   */
  get compactionCount(): number {
    return this._compactionCount
  }

  /**
   * Check if the conversation has been compacted.
   */
  isCompacted(): boolean {
    return this._compactionCount > 0
  }

  /**
   * Replace the entire conversation with a summary.
   * Preserves the system prompt and adds the summary as context.
   * Marks the summary with a special marker so the agent knows context was compacted.
   */
  replaceWithSummary(summary: string): void {
    this._compactionCount++
    const compactionNote = this._compactionCount > 1
      ? `(Compaction #${this._compactionCount})`
      : ''

    this.messages = [
      { role: 'system', content: this.systemPrompt },
      {
        role: 'user',
        content: `${SUMMARY_MARKER} ${compactionNote}

The conversation history has been compacted to reduce context size. Below is a summary of the previous conversation:

---

${summary}

---

Continue from where the conversation left off. If there are pending tasks, proceed with them. If you need clarification, ask.`
      },
      {
        role: 'assistant',
        content: `I've reviewed the conversation summary and understand the context. I'll continue from where we left off.

${this._compactionCount > 1 ? `Note: This is compaction #${this._compactionCount}. Some earlier details may have been condensed.` : ''}

What would you like me to focus on next, or should I proceed with any pending tasks from the summary?`
      }
    ]

    // Reset token count after compaction (will be updated on next API call)
    this._lastPromptTokens = 0
  }
}
