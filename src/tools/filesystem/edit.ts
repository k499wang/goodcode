import fs from 'node:fs/promises'
import path from 'node:path'
import type { Tool } from '../types.js'

/**
 * Count occurrences of a substring in a string
 */
function countOccurrences(text: string, search: string): number {
  let count = 0
  let pos = 0
  while ((pos = text.indexOf(search, pos)) !== -1) {
    count++
    pos += search.length
  }
  return count
}

/**
 * Get line number for a character position
 */
function getLineNumber(text: string, position: number): number {
  return text.slice(0, position).split('\n').length
}

/**
 * Generate a simple diff showing the change
 */
function generateDiff(
  oldContent: string,
  newContent: string,
  oldString: string,
  newString: string,
  filePath: string
): string {
  const position = oldContent.indexOf(oldString)
  if (position === -1) return ''

  const lineNum = getLineNumber(oldContent, position)
  const oldLines = oldString.split('\n')
  const newLines = newString.split('\n')

  const lines: string[] = [`--- ${filePath}`, `+++ ${filePath}`]

  // Show context: which lines changed
  const startLine = lineNum
  const oldEndLine = startLine + oldLines.length - 1
  const newEndLine = startLine + newLines.length - 1

  lines.push(`@@ -${startLine},${oldLines.length} +${startLine},${newLines.length} @@`)

  // Show removed lines
  for (const line of oldLines) {
    lines.push(`- ${line}`)
  }

  // Show added lines
  for (const line of newLines) {
    lines.push(`+ ${line}`)
  }

  return lines.join('\n')
}

export function createEditTool(): Tool {
  return {
    name: 'edit',
    description: `Edit file contents by replacing text.

IMPORTANT RULES:
1. The old_string must be UNIQUE in the file (unless using replace_all)
2. If old_string appears multiple times, the edit will FAIL
3. Use replace_all: true to replace ALL occurrences
4. Include enough surrounding context in old_string to make it unique
5. Preserve exact indentation (spaces/tabs) in both old_string and new_string

TIPS FOR UNIQUE MATCHES:
- Include the full line or multiple lines
- Include distinctive comments or variable names
- Include surrounding context (lines before/after)

Example: Instead of replacing "return true", replace the full line:
  old_string: "  if (valid) {\\n    return true\\n  }"
  new_string: "  if (valid) {\\n    return success\\n  }"`,
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Absolute or relative path to the file to edit'
        },
        old_string: {
          type: 'string',
          description: 'The exact text to find and replace (must be unique unless using replace_all)'
        },
        new_string: {
          type: 'string',
          description: 'The text to replace it with'
        },
        replace_all: {
          type: 'boolean',
          description: 'If true, replace ALL occurrences. If false (default), old_string must be unique.'
        }
      },
      required: ['path', 'old_string', 'new_string'],
      additionalProperties: false
    },
    async execute(args, context) {
      const filePath = path.resolve(context.cwd, String(args.path ?? ''))
      const oldString = args.old_string != null ? String(args.old_string) : ''
      const newString = args.new_string != null ? String(args.new_string) : ''
      const replaceAll = Boolean(args.replace_all)

      // Validate inputs
      if (!args.path) {
        return { content: 'Error: path is required', isError: true }
      }

      if (args.old_string == null || oldString === '') {
        return { content: 'Error: old_string is required and cannot be empty', isError: true }
      }

      if (args.new_string == null) {
        return { content: 'Error: new_string is required (use empty string to delete text)', isError: true }
      }

      if (oldString === newString) {
        return { content: 'Error: old_string and new_string are identical', isError: true }
      }

      // Read the file
      let content: string
      try {
        content = await fs.readFile(filePath, 'utf8')
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        return { content: `Error reading file: ${msg}`, isError: true }
      }

      // Count occurrences
      const occurrences = countOccurrences(content, oldString)

      if (occurrences === 0) {
        // Provide helpful error message
        const preview = oldString.length > 100 ? oldString.slice(0, 100) + '...' : oldString
        return {
          content: `Error: old_string not found in ${filePath}\n\nSearched for:\n${preview}\n\nMake sure the text matches exactly, including whitespace and indentation.`,
          isError: true
        }
      }

      if (occurrences > 1 && !replaceAll) {
        // Find line numbers of all occurrences for helpful error
        const lineNumbers: number[] = []
        let pos = 0
        while ((pos = content.indexOf(oldString, pos)) !== -1) {
          lineNumbers.push(getLineNumber(content, pos))
          pos += oldString.length
        }

        return {
          content: `Error: old_string appears ${occurrences} times in the file (lines: ${lineNumbers.join(', ')}).\n\nThe edit would be ambiguous. Either:\n1. Add more context to old_string to make it unique\n2. Use replace_all: true to replace all occurrences`,
          isError: true
        }
      }

      // Generate diff before making changes
      const diff = generateDiff(content, content, oldString, newString, filePath)

      // Perform the replacement
      let updated: string
      let replacementCount: number

      if (replaceAll) {
        // Replace all occurrences
        updated = content.split(oldString).join(newString)
        replacementCount = occurrences
      } else {
        // Replace single occurrence (we've verified there's exactly one)
        updated = content.replace(oldString, newString)
        replacementCount = 1
      }

      // Verify the change was made
      if (updated === content) {
        return { content: 'Error: No changes were made (replacement resulted in identical content)', isError: true }
      }

      // Write the file
      try {
        await fs.writeFile(filePath, updated, 'utf8')
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        return { content: `Error writing file: ${msg}`, isError: true }
      }

      // Success message with diff
      const summary = replaceAll && replacementCount > 1
        ? `Replaced ${replacementCount} occurrences in ${filePath}`
        : `Updated ${filePath}`

      return {
        content: `${summary}\n\n${diff}`
      }
    }
  }
}
