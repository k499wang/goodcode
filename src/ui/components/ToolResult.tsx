import React, { useMemo } from 'react'
import { Box, Text } from 'ink'
import { theme } from '../theme.js'
import { maybeFormatDiff } from '../../utils/diff.js'
import { highlightCode } from '../../utils/syntax.js'
import { truncate } from '../../utils/truncate.js'

interface ToolResultProps {
  name: string
  content: string
  isError?: boolean
}

// Tools that typically return code or structured content
const CODE_TOOLS = ['read', 'grep', 'glob']
const DIFF_TOOLS = ['git_diff', 'edit']

// Detect if content looks like code based on common patterns
function looksLikeCode(content: string): boolean {
  const codeIndicators = [
    /^import\s+/m,
    /^export\s+/m,
    /^function\s+/m,
    /^const\s+/m,
    /^let\s+/m,
    /^class\s+/m,
    /^def\s+/m,
    /^async\s+/m,
    /^\s*\/\//m,
    /^\s*#/m,
    /\{\s*$/m,
    /=>\s*\{/m
  ]
  return codeIndicators.some((pattern) => pattern.test(content))
}

// Detect language from content
function detectLanguageFromContent(content: string): string | undefined {
  if (/^import\s+.*from\s+['"]/.test(content)) return 'typescript'
  if (/^from\s+\w+\s+import/.test(content)) return 'python'
  if (/^package\s+\w+/.test(content)) return 'go'
  if (/^use\s+\w+/.test(content)) return 'rust'
  if (/^require\s*\(/.test(content)) return 'javascript'
  if (/^#include\s*</.test(content)) return 'cpp'
  if (/^\s*<\?php/.test(content)) return 'php'
  if (/^#!/.test(content)) return 'bash'
  return undefined
}

export function ToolResult({ name, content, isError }: ToolResultProps): JSX.Element {
  const formattedContent = useMemo(() => {
    // Don't format empty content
    if (!content.trim()) {
      return content
    }

    // Format diff output for git_diff and edit tools
    if (DIFF_TOOLS.includes(name)) {
      return maybeFormatDiff(content)
    }

    // Format code output for read tool
    if (name === 'read' && looksLikeCode(content)) {
      const lang = detectLanguageFromContent(content)
      return highlightCode(content, lang)
    }

    // For grep results, highlight the file paths
    if (name === 'grep') {
      const lines = content.split('\n')
      return lines
        .map((line) => {
          const match = line.match(/^([^:]+):(\d+):(.*)$/)
          if (match) {
            const [, file, lineNum, text] = match
            return `\x1b[36m${file}\x1b[0m:\x1b[33m${lineNum}\x1b[0m:${text}`
          }
          return line
        })
        .join('\n')
    }

    // For glob results, highlight file paths
    if (name === 'glob') {
      const lines = content.split('\n')
      return lines.map((line) => `\x1b[36m${line}\x1b[0m`).join('\n')
    }

    return content
  }, [name, content])

  const visibleContent = useMemo(() => truncate(formattedContent, 400), [formattedContent])
  const statusIcon = isError ? '✗' : '✓'
  const statusColor = isError ? theme.error : theme.success

  return (
    <Box
      flexDirection="column"
      marginBottom={1}
      borderStyle="single"
      borderLeft={true}
      borderRight={false}
      borderTop={false}
      borderBottom={false}
      borderColor={statusColor}
      paddingLeft={1}
    >
      <Box>
        <Text color={statusColor}>{statusIcon} </Text>
        <Text color={theme.dim}>Result</Text>
      </Box>
      <Box marginTop={0} paddingLeft={2}>
        <Text dimColor>{visibleContent}</Text>
      </Box>
    </Box>
  )
}
