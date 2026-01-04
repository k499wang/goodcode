import React from 'react'
import { Box, Text } from 'ink'
import TextInput from 'ink-text-input'
import { theme } from '../theme.js'

interface InputBoxProps {
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
  disabled?: boolean
  placeholder?: string
}

export function InputBox({ value, onChange, onSubmit, disabled, placeholder }: InputBoxProps): JSX.Element {
  return (
    <Box borderStyle="round" borderColor={disabled ? theme.dim : theme.secondary} paddingX={1}>
      <Text color={theme.secondary}>❯ </Text>
      <TextInput
        value={value}
        onChange={onChange}
        onSubmit={onSubmit}
        placeholder={placeholder}
        // @ts-ignore: types for ink-text-input are slightly off
        showCursor={!disabled}
      />
    </Box>
  )
}
