import React, { useMemo } from 'react'
import { Box, Text } from 'ink'
import { theme } from '../theme.js'
import { renderMarkdown } from '../../utils/markdown.js'

interface MessageProps {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export function Message({ role, content }: MessageProps): JSX.Element {
  const label = role === 'user' ? 'USER' : role === 'assistant' ? 'CORETHINK' : 'SYSTEM'
  const color = role === 'assistant' ? theme.primary : role === 'user' ? theme.secondary : theme.dim

  const renderedContent = useMemo(() => {
    // Render markdown for all roles to support code blocks in user inputs too
    if (content.trim()) {
      return renderMarkdown(content)
    }
    return content
  }, [content])

  if (role === 'system') {
    return (
      <Box flexDirection="column" marginBottom={1} borderStyle="single" borderColor={theme.dim} paddingX={1}>
        <Text color={theme.dim}>{renderedContent}</Text>
      </Box>
    )
  }

  return (
    <Box flexDirection="column" marginBottom={1}>
      <Box marginBottom={0}>
        <Text color={color} bold>
          {label}
        </Text>
      </Box>
      <Box paddingLeft={1} borderStyle="single" borderLeft={true} borderTop={false} borderRight={false} borderBottom={false} borderColor={color}>
        <Text>{renderedContent}</Text>
      </Box>
    </Box>
  )
}
