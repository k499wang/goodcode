import { randomUUID } from 'node:crypto'

export type TaskStatus = 'running' | 'completed' | 'error'

export interface BackgroundTask {
  id: string
  description: string
  agentType: string
  status: TaskStatus
  startedAt: Date
  completedAt?: Date
  result?: string
  error?: string
}

/**
 * Manages background tasks for the Task tool.
 * Tracks running tasks and stores their results for later retrieval.
 */
class BackgroundTaskManager {
  private tasks = new Map<string, BackgroundTask>()
  private maxCompletedTasks = 50 // Keep last N completed tasks

  /**
   * Create a new background task and return its ID.
   */
  createTask(description: string, agentType: string): string {
    const id = randomUUID().slice(0, 8) // Short ID for easier reference
    const task: BackgroundTask = {
      id,
      description,
      agentType,
      status: 'running',
      startedAt: new Date()
    }
    this.tasks.set(id, task)
    return id
  }

  /**
   * Mark a task as completed with its result.
   */
  completeTask(id: string, result: string): void {
    const task = this.tasks.get(id)
    if (task) {
      task.status = 'completed'
      task.completedAt = new Date()
      task.result = result
      this.pruneOldTasks()
    }
  }

  /**
   * Mark a task as failed with an error message.
   */
  failTask(id: string, error: string): void {
    const task = this.tasks.get(id)
    if (task) {
      task.status = 'error'
      task.completedAt = new Date()
      task.error = error
      this.pruneOldTasks()
    }
  }

  /**
   * Get a task by ID.
   */
  getTask(id: string): BackgroundTask | undefined {
    return this.tasks.get(id)
  }

  /**
   * Get all tasks (for listing).
   */
  getAllTasks(): BackgroundTask[] {
    return Array.from(this.tasks.values()).sort(
      (a, b) => b.startedAt.getTime() - a.startedAt.getTime()
    )
  }

  /**
   * Get all running tasks.
   */
  getRunningTasks(): BackgroundTask[] {
    return this.getAllTasks().filter((t) => t.status === 'running')
  }

  /**
   * Wait for a task to complete with optional timeout.
   */
  async waitForTask(id: string, timeoutMs: number = 30000): Promise<BackgroundTask | undefined> {
    const startTime = Date.now()
    const pollInterval = 100

    while (Date.now() - startTime < timeoutMs) {
      const task = this.tasks.get(id)
      if (!task) return undefined
      if (task.status !== 'running') return task

      await new Promise((resolve) => setTimeout(resolve, pollInterval))
    }

    // Timeout - return current state
    return this.tasks.get(id)
  }

  /**
   * Remove old completed tasks to prevent memory growth.
   */
  private pruneOldTasks(): void {
    const completed = this.getAllTasks().filter((t) => t.status !== 'running')
    if (completed.length > this.maxCompletedTasks) {
      const toRemove = completed.slice(this.maxCompletedTasks)
      for (const task of toRemove) {
        this.tasks.delete(task.id)
      }
    }
  }
}

// Singleton instance
export const taskManager = new BackgroundTaskManager()
