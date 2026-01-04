import React, { useEffect, useState } from 'react'
import { Box, Text } from 'ink'
import { theme } from '../theme.js'
import { getTodos, subscribeTodos, type TodoItem } from '../../tools/agent/todo.js'

export function TodoPanel(): JSX.Element | null {
  const [todos, setTodos] = useState<TodoItem[]>(getTodos())

  useEffect(() => {
    // Subscribe to todo changes
    const unsubscribe = subscribeTodos((newTodos) => {
      setTodos([...newTodos])
    })
    return unsubscribe
  }, [])

  if (todos.length === 0) {
    return null
  }

  const pending = todos.filter(t => t.status === 'pending').length
  const inProgress = todos.filter(t => t.status === 'in_progress').length
  const completed = todos.filter(t => t.status === 'completed').length

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={theme.dim}
      paddingLeft={1}
      paddingRight={1}
      marginBottom={1}
    >
      <Box marginBottom={0}>
        <Text color={theme.header} bold>Tasks </Text>
        <Text color={theme.dim}>
          ({completed}/{todos.length} done)
        </Text>
      </Box>
      {todos.map((todo, i) => {
        const icon = todo.status === 'completed' ? '✓' : todo.status === 'in_progress' ? '→' : '○'
        const color = todo.status === 'completed'
          ? theme.success
          : todo.status === 'in_progress'
            ? theme.warning
            : theme.dim
        const textColor = todo.status === 'completed' ? theme.dim : theme.text

        return (
          <Box key={i}>
            <Text color={color}>{icon} </Text>
            <Text color={textColor} dimColor={todo.status === 'completed'}>
              {todo.content}
            </Text>
            {todo.priority === 'high' && <Text color={theme.error}> [!]</Text>}
          </Box>
        )
      })}
    </Box>
  )
}
