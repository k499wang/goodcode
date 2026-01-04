// ANSI color codes
const COLORS = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m'
}

/**
 * Format a unified diff with colors
 * Handles standard unified diff format (git diff, diff -u, etc.)
 */
export function formatDiff(text: string): string {
  const lines = text.split('\n')
  const formatted: string[] = []

  for (const line of lines) {
    if (line.startsWith('+++') || line.startsWith('---')) {
      // File headers
      formatted.push(`${COLORS.bold}${COLORS.cyan}${line}${COLORS.reset}`)
    } else if (line.startsWith('@@')) {
      // Hunk headers
      formatted.push(`${COLORS.cyan}${line}${COLORS.reset}`)
    } else if (line.startsWith('+') && !line.startsWith('+++')) {
      // Added lines
      formatted.push(`${COLORS.green}${line}${COLORS.reset}`)
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      // Removed lines
      formatted.push(`${COLORS.red}${line}${COLORS.reset}`)
    } else if (line.startsWith('diff ')) {
      // Diff command line
      formatted.push(`${COLORS.bold}${line}${COLORS.reset}`)
    } else if (line.startsWith('index ') || line.startsWith('new file') || line.startsWith('deleted file')) {
      // Git metadata
      formatted.push(`${COLORS.gray}${line}${COLORS.reset}`)
    } else {
      // Context lines (unchanged)
      formatted.push(line)
    }
  }

  return formatted.join('\n')
}

/**
 * Format an inline diff showing old vs new values
 * Useful for edit tool results
 */
export function formatInlineDiff(oldText: string, newText: string): string {
  const output: string[] = []

  output.push(`${COLORS.gray}┌─ Changes ────────────────────────────────────────────────${COLORS.reset}`)

  // Show removed content
  if (oldText.trim()) {
    const oldLines = oldText.split('\n')
    output.push(`${COLORS.red}${COLORS.bold}  - Removed:${COLORS.reset}`)
    for (const line of oldLines) {
      output.push(`${COLORS.red}    ${line}${COLORS.reset}`)
    }
  }

  // Show added content
  if (newText.trim()) {
    const newLines = newText.split('\n')
    output.push(`${COLORS.green}${COLORS.bold}  + Added:${COLORS.reset}`)
    for (const line of newLines) {
      output.push(`${COLORS.green}    ${line}${COLORS.reset}`)
    }
  }

  output.push(`${COLORS.gray}└${'─'.repeat(60)}${COLORS.reset}`)

  return output.join('\n')
}

/**
 * Check if text looks like a unified diff
 */
export function isDiff(text: string): boolean {
  // Check for common diff markers
  return (
    text.includes('@@') ||
    (text.includes('---') && text.includes('+++')) ||
    text.startsWith('diff ') ||
    /^[+-][^+-]/m.test(text)
  )
}

/**
 * Format text as diff if it looks like one, otherwise return as-is
 */
export function maybeFormatDiff(text: string): string {
  if (isDiff(text)) {
    return formatDiff(text)
  }
  return text
}
