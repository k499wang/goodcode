import React from 'react'
import { Text } from 'ink'
import { theme } from '../theme.js'

interface ErrorBoundaryState {
  error?: Error
}

export class ErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  state: ErrorBoundaryState = {}

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  render(): JSX.Element {
    if (this.state.error) {
      return <Text color={theme.error}>UI Error: {this.state.error.message}</Text>
    }
    return <>{this.props.children}</>
  }
}
