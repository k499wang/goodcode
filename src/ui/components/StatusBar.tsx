import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../theme.js'
import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../theme.js'
import type { TokenUsage } from '../../api/types.js'

interface StatusBarProps {
  status?: string
  usage?: TokenUsage
}

export function StatusBar({ status, usage }: StatusBarProps): JSX.Element {
  return (
    <Box
      borderStyle="single"
      borderTop={true}
      borderBottom={false}
      borderLeft={false}
      borderRight={false}
      borderColor={theme.dim}
      paddingTop={0}
      marginTop={1}
      flexDirection="row"
      justifyContent="space-between"
    >
      <Text color={theme.dim}>{status || 'Ready'}</Text>
      {usage && (
        <Text color={theme.dim}>
          In: {usage.input_tokens} | Out: {usage.output_tokens} | Total: {usage.total_tokens}
        </Text>
      )}
    </Box>
  )
}
