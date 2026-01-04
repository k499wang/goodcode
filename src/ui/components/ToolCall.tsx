import React, { useMemo } from 'react'
import { Box, Text } from 'ink'
import { theme } from '../theme.js'

interface ToolCallProps {
  name: string
  argumentsText: string
}

export function ToolCall({ name, argumentsText }: ToolCallProps): JSX.Element {
  const parsedArgs = useMemo(() => {
    if (!argumentsText) return null
    try {
      return JSON.parse(argumentsText)
    } catch {
      return null
    }
  }, [argumentsText])

  const renderValue = (value: unknown): React.ReactNode => {
    if (value === null || value === undefined) {
      return <Text color={theme.dim}>None</Text>
    }
    if (typeof value === 'string') {
      const isMultiLine = value.includes('\n')
      if (isMultiLine) {
        return (
          <Box borderStyle="single" borderColor={theme.dim} paddingX={1} marginTop={0}>
             <Text color={theme.string}>{value}</Text>
          </Box>
        )
      }
      return <Text color={theme.string}>"{value}"</Text>
    }
    return <Text color={theme.number}>{JSON.stringify(value)}</Text>
  }

  return (
    <Box
      flexDirection="column"
      marginBottom={1}
      borderStyle="round"
      borderColor={theme.dim}
      paddingX={1}
    >
      <Box marginBottom={parsedArgs ? 1 : 0}>
        <Text color={theme.dim}>Running: </Text>
        <Text color={theme.function} bold>{name}</Text>
      </Box>
      
      {parsedArgs && typeof parsedArgs === 'object' && !Array.isArray(parsedArgs) ? (
        <Box flexDirection="column" paddingLeft={1}>
          {Object.entries(parsedArgs).map(([key, value]) => (
            <Box key={key} flexDirection="row" marginBottom={0}>
              <Text color={theme.keyword}>{key}: </Text>
              <Box marginLeft={1}>
                {renderValue(value)}
              </Box>
            </Box>
          ))}
        </Box>
      ) : argumentsText ? (
        <Text>{argumentsText}</Text>
      ) : null}
    </Box>
  )
}
