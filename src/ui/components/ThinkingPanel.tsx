import React from 'react'
import { Text } from 'ink'
import { Collapsible } from './Collapsible.js'

interface ThinkingPanelProps {
  content: string
  collapsed: boolean
}

export function ThinkingPanel({ content, collapsed }: ThinkingPanelProps): JSX.Element {
  if (!content) return <></>
  return (
    <Collapsible title="Thinking" collapsed={collapsed}>
      <Text>{content}</Text>
    </Collapsible>
  )
}
