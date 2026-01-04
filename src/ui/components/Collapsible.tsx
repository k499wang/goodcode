import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../theme.js'

interface CollapsibleProps {
  title: string
  collapsed: boolean
  children: React.ReactNode
}

export function Collapsible({ title, collapsed, children }: CollapsibleProps): JSX.Element {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Text color={theme.dim}>{collapsed ? '>' : 'v'} {title}</Text>
      {!collapsed && <Box marginLeft={2}>{children}</Box>}
    </Box>
  )
}
