import type { Tool } from '../types.js'

export interface TodoItem {
  content: string
  status: 'pending' | 'in_progress' | 'completed'
  priority?: 'high' | 'medium' | 'low'
}

// Session-scoped todo state (persists for the lifetime of the process)
let todos: TodoItem[] = []

// Subscribers for reactive updates
type TodoListener = (todos: TodoItem[]) => void
const listeners: Set<TodoListener> = new Set()

export function getTodos(): TodoItem[] {
  return [...todos]
}

export function setTodos(newTodos: TodoItem[]): void {
  todos = [...newTodos]
  // Notify all listeners
  for (const listener of listeners) {
    listener(todos)
  }
}

export function clearTodos(): void {
  todos = []
  for (const listener of listeners) {
    listener(todos)
  }
}

export function subscribeTodos(listener: TodoListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function createTodoReadTool(): Tool {
  return {
    name: 'todo_read',
    description: 'Read the current todo list for this session.',
    parameters: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    async execute() {
      if (todos.length === 0) {
        return { content: 'No todos in the current session.' }
      }

      const formatted = todos.map((todo, i) => {
        const status = todo.status === 'completed' ? '✓' : todo.status === 'in_progress' ? '→' : '○'
        const priority = todo.priority ? ` [${todo.priority}]` : ''
        return `${i + 1}. ${status} ${todo.content}${priority}`
      }).join('\n')

      return { content: formatted }
    }
  }
}

export function createTodoWriteTool(): Tool {
  return {
    name: 'todo_write',
    description: `Update the todo list for tracking multi-step tasks.

CRITICAL - ALWAYS UPDATE TODOS:
- Mark todo "completed" IMMEDIATELY after finishing each step
- Do NOT batch completions - update after EVERY step
- Mark next todo "in_progress" when starting it

WHEN TO USE:
- Tasks with 3+ steps
- Complex work that benefits from tracking

WORKFLOW:
1. Create todos BEFORE starting work
2. Mark ONE todo "in_progress"
3. Complete the task
4. IMMEDIATELY call todo_write to mark it "completed"
5. Repeat for next todo

Each todo: { content: string, status: "pending"|"in_progress"|"completed" }`,
    parameters: {
      type: 'object',
      properties: {
        todos: {
          type: 'array',
          description: 'The complete updated todo list',
          items: {
            type: 'object',
            properties: {
              content: { type: 'string', description: 'Brief task description' },
              status: {
                type: 'string',
                enum: ['pending', 'in_progress', 'completed'],
                description: 'Task status'
              },
              priority: {
                type: 'string',
                enum: ['high', 'medium', 'low'],
                description: 'Optional priority level'
              }
            },
            required: ['content', 'status']
          }
        }
      },
      required: ['todos'],
      additionalProperties: false
    },
    async execute(args) {
      const newTodos = args.todos as TodoItem[]

      if (!Array.isArray(newTodos)) {
        return { content: 'Invalid todos format: expected array', isError: true }
      }

      // Validate each todo
      for (const todo of newTodos) {
        if (!todo.content || typeof todo.content !== 'string') {
          return { content: 'Each todo must have a content string', isError: true }
        }
        if (!['pending', 'in_progress', 'completed'].includes(todo.status)) {
          return { content: `Invalid status: ${todo.status}`, isError: true }
        }
      }

      setTodos(newTodos)

      const pending = newTodos.filter(t => t.status === 'pending').length
      const inProgress = newTodos.filter(t => t.status === 'in_progress').length
      const completed = newTodos.filter(t => t.status === 'completed').length

      return {
        content: `Todo list updated: ${pending} pending, ${inProgress} in progress, ${completed} completed.`
      }
    }
  }
}
