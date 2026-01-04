import React from 'react'
import { Box } from 'ink'
import type { ChatItem } from '../types.js'
import { Message } from './Message.js'
import { ToolCall } from './ToolCall.js'
import { ToolResult } from './ToolResult.js'

interface MessageListProps {
  items: ChatItem[]
}

export function MessageList({ items }: MessageListProps): JSX.Element {
  return (
    <Box flexDirection="column" marginTop={1}>
      {items.map((item) => {
        if (item.type === 'message') {
          return <Message key={item.id} role={item.role} content={item.content} />
        }
        if (item.type === 'tool_call') {
          return <ToolCall key={item.id} name={item.name} argumentsText={item.arguments} />
        }
        return <ToolResult key={item.id} name={item.name} content={item.content} isError={item.isError} />
      })}
    </Box>
  )
}
