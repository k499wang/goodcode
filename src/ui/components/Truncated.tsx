import React from 'react'
import { Text } from 'ink'

interface TruncatedProps {
  text: string
  maxLength?: number
}

export function Truncated({ text, maxLength = 2000 }: TruncatedProps): JSX.Element {
  if (text.length <= maxLength) {
    return <Text>{text}</Text>
  }
  return <Text>{text.slice(0, maxLength)}...[truncated]</Text>
}
