export const theme = {
  // Primary colors
  primary: 'cyan',
  secondary: 'blue',
  accent: 'green',
  
  // UI Elements
  header: 'cyan',
  border: 'gray',
  
  // Status colors
  success: 'green',
  error: 'red',
  warning: 'yellow',
  info: 'blue',

  // Text colors
  text: 'white',
  dim: 'gray',
  muted: 'gray',

  // Syntax colors (for code highlighting if applicable)
  keyword: 'magenta',
  string: 'green',
  number: 'yellow',
  comment: 'gray',
  type: 'blue',
  function: 'cyan'
} as const

export type ThemeColor = keyof typeof theme