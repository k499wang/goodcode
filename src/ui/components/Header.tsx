import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../theme.js'

interface HeaderProps {
  model?: string
  trustMode?: boolean
  readOnly?: boolean
}

export function Header({ model, trustMode, readOnly }: HeaderProps): JSX.Element {
  return (
    <Box
      borderStyle="round"
      borderColor={theme.primary}
      paddingX={1}
      flexDirection="row"
      justifyContent="space-between"
      marginBottom={1}
    >
      <Box>
        <Text color={theme.primary} bold>CoreThink</Text>
      </Box>
      <Box gap={2}>
        {model && (
          <Text color={theme.dim}>
            Model: <Text color={theme.secondary}>{model}</Text>
          </Text>
        )}
        {trustMode !== undefined && (
          <Text color={trustMode ? theme.success : theme.dim}>
            {trustMode ? 'Trust Mode' : 'Safe Mode'}
          </Text>
        )}
        {readOnly && <Text color={theme.warning}>READ ONLY</Text>}
      </Box>
    </Box>
  )
}
