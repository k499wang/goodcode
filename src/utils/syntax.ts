import { highlight, supportsLanguage } from 'cli-highlight'

// Map common language aliases to their highlight.js names
const LANGUAGE_ALIASES: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  jsx: 'javascript',
  py: 'python',
  rb: 'ruby',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  yml: 'yaml',
  md: 'markdown',
  rs: 'rust',
  go: 'go',
  dockerfile: 'dockerfile',
  docker: 'dockerfile',
  makefile: 'makefile',
  make: 'makefile',
  kt: 'kotlin',
  swift: 'swift',
  objc: 'objectivec',
  'objective-c': 'objectivec',
  cs: 'csharp',
  'c#': 'csharp',
  cpp: 'cpp',
  'c++': 'cpp',
  h: 'c',
  hpp: 'cpp',
  sql: 'sql',
  graphql: 'graphql',
  gql: 'graphql',
  tf: 'hcl',
  terraform: 'hcl',
  proto: 'protobuf',
  protobuf: 'protobuf'
}

// Theme colors using ANSI escape codes
const THEME = {
  keyword: '\x1b[35m', // Magenta
  built_in: '\x1b[36m', // Cyan
  type: '\x1b[33m', // Yellow
  literal: '\x1b[34m', // Blue
  number: '\x1b[34m', // Blue
  regexp: '\x1b[31m', // Red
  string: '\x1b[32m', // Green
  subst: '\x1b[36m', // Cyan
  symbol: '\x1b[34m', // Blue
  class: '\x1b[33m', // Yellow
  function: '\x1b[36m', // Cyan
  title: '\x1b[36m', // Cyan
  params: '\x1b[0m', // Reset
  comment: '\x1b[90m', // Gray
  doctag: '\x1b[90m', // Gray
  meta: '\x1b[90m', // Gray
  'meta-keyword': '\x1b[35m', // Magenta
  'meta-string': '\x1b[32m', // Green
  section: '\x1b[1m', // Bold
  tag: '\x1b[35m', // Magenta
  name: '\x1b[34m', // Blue
  'builtin-name': '\x1b[36m', // Cyan
  attr: '\x1b[33m', // Yellow
  attribute: '\x1b[33m', // Yellow
  variable: '\x1b[31m', // Red
  bullet: '\x1b[34m', // Blue
  code: '\x1b[32m', // Green
  emphasis: '\x1b[3m', // Italic
  strong: '\x1b[1m', // Bold
  formula: '\x1b[32m', // Green
  link: '\x1b[34m', // Blue
  quote: '\x1b[90m', // Gray
  'selector-tag': '\x1b[35m', // Magenta
  'selector-id': '\x1b[34m', // Blue
  'selector-class': '\x1b[33m', // Yellow
  'selector-attr': '\x1b[36m', // Cyan
  'selector-pseudo': '\x1b[35m', // Magenta
  'template-tag': '\x1b[35m', // Magenta
  'template-variable': '\x1b[31m', // Red
  addition: '\x1b[32m', // Green
  deletion: '\x1b[31m', // Red
  default: '\x1b[0m' // Reset
}

function resolveLanguage(lang?: string): string | undefined {
  if (!lang) return undefined

  const normalized = lang.toLowerCase().trim()

  // Check aliases first
  if (LANGUAGE_ALIASES[normalized]) {
    return LANGUAGE_ALIASES[normalized]
  }

  // Check if language is directly supported
  if (supportsLanguage(normalized)) {
    return normalized
  }

  return undefined
}

export function highlightCode(code: string, language?: string): string {
  try {
    const resolvedLang = resolveLanguage(language)

    if (!resolvedLang) {
      // No language specified or unsupported - return with gray code block markers
      const lines = code.split('\n')
      const boxTop = '\x1b[90m┌' + '─'.repeat(60) + '\x1b[0m'
      const boxBottom = '\x1b[90m└' + '─'.repeat(60) + '\x1b[0m'
      const content = lines.map((line) => `\x1b[90m│\x1b[0m ${line}`).join('\n')
      return `${boxTop}\n${content}\n${boxBottom}`
    }

    // Highlight with the resolved language
    const highlighted = highlight(code, {
      language: resolvedLang,
      theme: THEME
    })

    // Wrap in a box with language label
    const lines = highlighted.split('\n')
    const langLabel = `\x1b[90m[${resolvedLang}]\x1b[0m`
    const boxTop = `\x1b[90m┌─${langLabel}${'─'.repeat(Math.max(0, 57 - resolvedLang.length))}\x1b[0m`
    const boxBottom = '\x1b[90m└' + '─'.repeat(60) + '\x1b[0m'
    const content = lines.map((line) => `\x1b[90m│\x1b[0m ${line}`).join('\n')

    return `${boxTop}\n${content}\n${boxBottom}`
  } catch (error) {
    // If highlighting fails, return plain code in a box
    const lines = code.split('\n')
    const boxTop = '\x1b[90m┌' + '─'.repeat(60) + '\x1b[0m'
    const boxBottom = '\x1b[90m└' + '─'.repeat(60) + '\x1b[0m'
    const content = lines.map((line) => `\x1b[90m│\x1b[0m ${line}`).join('\n')
    return `${boxTop}\n${content}\n${boxBottom}`
  }
}

// Export for testing individual language detection
export function detectLanguage(lang: string): string | undefined {
  return resolveLanguage(lang)
}
