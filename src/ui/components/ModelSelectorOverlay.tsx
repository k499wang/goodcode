import React from 'react'
import { Box, Text } from 'ink'

interface ModelSelectorOverlayProps {
  models: string[]
  current?: string
}

export function ModelSelectorOverlay({ models, current }: ModelSelectorOverlayProps): JSX.Element {
  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor="yellow"
      padding={1}
      marginBottom={1}
    >
      <Text color="yellow">
        Select a model (run `/model {'<'}name{'>'}` to choose):
      </Text>
      {models.map((model) => (
        <Text key={model} color={model === current ? 'green' : undefined}>
          {model === current ? '●' : '○'} {model}
        </Text>
      ))}
    </Box>
  )
}
