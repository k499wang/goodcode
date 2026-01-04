import React from 'react'
import { Text } from 'ink'
import Spinner from 'ink-spinner'

interface SpinnerProps {
  label?: string
}

export function LoadingSpinner({ label }: SpinnerProps): JSX.Element {
  return (
    <Text>
      <Spinner type="dots" /> {label ?? 'Working...'}
    </Text>
  )
}
