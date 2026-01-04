import fs from 'node:fs/promises'
import path from 'node:path'
import type { Tool, ToolContext, ToolResult } from '../types.js'
import type { JsonSchema } from '../../api/types.js'

// Common directories/files to ignore
const IGNORED_PATTERNS = new Set([
  'node_modules',
  '.git',
  '.svn',
  '.hg',
  '__pycache__',
  '.pytest_cache',
  '.mypy_cache',
  '.tox',
  '.nox',
  '.coverage',
  '.nyc_output',
  'coverage',
  '.next',
  '.nuxt',
  '.output',
  'dist',
  'build',
  '.cache',
  '.parcel-cache',
  '.turbo',
  '.vercel',
  '.netlify',
  'venv',
  '.venv',
  'env',
  '.env.local',
  '.DS_Store',
  'Thumbs.db',
  '*.pyc',
  '*.pyo',
  '*.class',
  '*.o',
  '*.obj'
])

interface TreeNode {
  name: string
  isDirectory: boolean
  children: TreeNode[]
}

function shouldIgnore(name: string): boolean {
  if (name.startsWith('.')) return true
  if (IGNORED_PATTERNS.has(name)) return true
  // Check wildcard patterns
  for (const pattern of IGNORED_PATTERNS) {
    if (pattern.startsWith('*.')) {
      const ext = pattern.slice(1)
      if (name.endsWith(ext)) return true
    }
  }
  return false
}

async function buildTree(
  dirPath: string,
  relativePath: string,
  maxFiles: number,
  fileCount: { count: number },
  maxDepth: number,
  currentDepth: number
): Promise<TreeNode[]> {
  if (fileCount.count >= maxFiles || currentDepth > maxDepth) {
    return []
  }

  let entries: Awaited<ReturnType<typeof fs.readdir>>
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true })
  } catch {
    return []
  }

  // Sort: directories first, then files, alphabetically
  entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1
    if (!a.isDirectory() && b.isDirectory()) return 1
    return a.name.localeCompare(b.name)
  })

  const nodes: TreeNode[] = []

  for (const entry of entries) {
    if (fileCount.count >= maxFiles) break
    if (shouldIgnore(entry.name)) continue

    fileCount.count++

    const node: TreeNode = {
      name: entry.name,
      isDirectory: entry.isDirectory(),
      children: []
    }

    if (entry.isDirectory() && currentDepth < maxDepth) {
      node.children = await buildTree(
        path.join(dirPath, entry.name),
        path.join(relativePath, entry.name),
        maxFiles,
        fileCount,
        maxDepth,
        currentDepth + 1
      )
    }

    nodes.push(node)
  }

  return nodes
}

function renderTree(nodes: TreeNode[], prefix = '', isLast = true): string {
  let output = ''

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    const isLastNode = i === nodes.length - 1
    const connector = isLastNode ? '└── ' : '├── '
    const childPrefix = isLastNode ? '    ' : '│   '

    const displayName = node.isDirectory ? `${node.name}/` : node.name
    output += `${prefix}${connector}${displayName}\n`

    if (node.children.length > 0) {
      output += renderTree(node.children, prefix + childPrefix, isLastNode)
    }
  }

  return output
}

export function createLsTool(): Tool {
  return {
    name: 'ls',
    description: `List directory contents in a tree structure.

Displays files and subdirectories in a hierarchical tree format, useful for understanding project structure.

Features:
- Shows directories first, then files (alphabetically)
- Automatically ignores common non-essential directories (node_modules, .git, dist, etc.)
- Limits output to prevent overwhelming results
- Configurable depth for deep directory structures

Use this tool when you need to:
- Understand the overall structure of a project
- Find where files are organized
- Get a quick overview of a directory's contents`,
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Directory path to list (default: current working directory)'
        },
        depth: {
          type: 'number',
          description: 'Maximum depth to traverse (default: 4, max: 10)'
        },
        max_files: {
          type: 'number',
          description: 'Maximum number of entries to show (default: 500, max: 1000)'
        }
      },
      required: []
    } as JsonSchema,

    async execute(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
      const inputPath = args.path ? String(args.path) : context.cwd
      const resolvedPath = path.isAbsolute(inputPath)
        ? inputPath
        : path.resolve(context.cwd, inputPath)

      const maxDepth = Math.min(Math.max(1, Number(args.depth) || 4), 10)
      const maxFiles = Math.min(Math.max(1, Number(args.max_files) || 500), 1000)

      // Verify directory exists
      try {
        const stat = await fs.stat(resolvedPath)
        if (!stat.isDirectory()) {
          return { content: `Not a directory: ${resolvedPath}`, isError: true }
        }
      } catch (error) {
        return { content: `Directory not found: ${resolvedPath}`, isError: true }
      }

      const fileCount = { count: 0 }
      const tree = await buildTree(resolvedPath, '', maxFiles, fileCount, maxDepth, 0)

      if (tree.length === 0) {
        return { content: `Directory is empty or all contents are ignored: ${resolvedPath}` }
      }

      const dirName = path.basename(resolvedPath) || resolvedPath
      let output = `${dirName}/\n`
      output += renderTree(tree)

      if (fileCount.count >= maxFiles) {
        output += `\n[Truncated: showing ${maxFiles} of more entries. Use max_files to see more.]`
      }

      return { content: output }
    }
  }
}
