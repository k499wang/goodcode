import React from 'react'
import { Box } from 'ink'

interface LayoutProps {
  children: React.ReactNode
}

export function Layout({ children }: LayoutProps): JSX.Element {
  return <Box flexDirection="column">{children}</Box>
}
