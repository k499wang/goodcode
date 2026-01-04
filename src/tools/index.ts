import type { ToolDefinition } from '../api/types.js'
import type { Tool } from './types.js'
import { createReadTool } from './filesystem/read.js'
import { createWriteTool } from './filesystem/write.js'
import { createEditTool } from './filesystem/edit.js'
import { createGlobTool } from './filesystem/glob.js'
import { createGrepTool } from './filesystem/grep.js'
import { createLsTool } from './filesystem/ls.js'
import { createBashTool } from './shell/bash.js'
import { createGitStatusTool } from './git/status.js'
import { createGitDiffTool } from './git/diff.js'
import { createGitCommitTool } from './git/commit.js'
import { createWebSearchTool } from './web/search.js'
import { createWebFetchTool } from './web/fetch.js'
import { createTaskTool } from './agent/task.js'
import { createTaskOutputTool } from './agent/taskOutput.js'
import { createTodoReadTool, createTodoWriteTool } from './agent/todo.js'

// Tools available to subagents (read-only exploration)
const SUBAGENT_TOOLS = new Set(['read', 'glob', 'grep', 'ls'])

export class ToolRegistry {
  private tools = new Map<string, Tool>()

  register(tool: Tool): void {
    this.tools.set(tool.name, tool)
  }

  get(name: string): Tool | undefined {
    return this.tools.get(name)
  }

  list(): Tool[] {
    return Array.from(this.tools.values())
  }

  definitions(): ToolDefinition[] {
    return this.list().map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters
      }
    }))
  }

  // Get tool definitions for subagents (restricted set)
  subagentDefinitions(): ToolDefinition[] {
    return this.list()
      .filter((tool) => SUBAGENT_TOOLS.has(tool.name))
      .map((tool) => ({
        type: 'function',
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters
        }
      }))
  }
}

export function createDefaultToolRegistry(): ToolRegistry {
  const registry = new ToolRegistry()
  registry.register(createReadTool())
  registry.register(createWriteTool())
  registry.register(createEditTool())
  registry.register(createGlobTool())
  registry.register(createGrepTool())
  registry.register(createLsTool())
  registry.register(createBashTool())
  registry.register(createGitStatusTool())
  registry.register(createGitDiffTool())
  registry.register(createGitCommitTool())
  registry.register(createWebSearchTool())
  registry.register(createWebFetchTool())
  registry.register(createTaskTool())
  registry.register(createTaskOutputTool())
  registry.register(createTodoReadTool())
  registry.register(createTodoWriteTool())
  return registry
}
