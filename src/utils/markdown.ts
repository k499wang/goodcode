import { Marked } from 'marked'
import { markedTerminal } from 'marked-terminal'
import { highlightCode } from './syntax.ts'

const marked = new Marked()

marked.use(
  markedTerminal({
    // Code block styling
    code: (code: string, lang?: string) => {
      return highlightCode(code, lang)
    },
    // Inline code styling
    codespan: (text: string) => {
      return `\x1b[36m${text}\x1b[0m` // Cyan for inline code
    },
    // Block quote styling
    blockquote: (text: string) => {
      const lines = text.split('\n').map((line) => `  │ ${line}`)
      return `\x1b[90m${lines.join('\n')}\x1b[0m`
    },
    // Heading styling
    heading: (text: string, level: number) => {
      const prefix = '#'.repeat(level)
      return `\x1b[1m\x1b[35m${prefix} ${text}\x1b[0m\n`
    },
    // List styling
    list: (body: string, ordered: boolean) => {
      return body
    },
    listitem: (text: string) => {
      return `  • ${text}\n`
    },
    // Link styling
    link: (href: string, title: string | null, text: string) => {
      return `\x1b[4m\x1b[34m${text}\x1b[0m (${href})`
    },
    // Bold
    strong: (text: string) => {
      return `\x1b[1m${text}\x1b[0m`
    },
    // Italic
    em: (text: string) => {
      return `\x1b[3m${text}\x1b[0m`
    },
    // Strikethrough
    del: (text: string) => {
      return `\x1b[9m${text}\x1b[0m`
    },
    // Horizontal rule
    hr: () => {
      return '\x1b[90m' + '─'.repeat(50) + '\x1b[0m\n'
    },
    // Table styling
    table: (header: string, body: string) => {
      return `${header}${body}\n`
    },
    tablerow: (content: string) => {
      return `${content}\n`
    },
    tablecell: (content: string, flags: { header: boolean; align: string | null }) => {
      if (flags.header) {
        return `\x1b[1m${content}\x1b[0m\t`
      }
      return `${content}\t`
    },
    // Paragraph - just return text with newline
    paragraph: (text: string) => {
      return `${text}\n`
    },
    // Images - show alt text and URL
    image: (href: string, title: string | null, alt: string) => {
      return `\x1b[90m[Image: ${alt || title || href}]\x1b[0m`
    },
    // Don't escape HTML in terminal
    html: (html: string) => {
      return html
    },
    // Width for wrapping (0 = no wrap)
    width: 0,
    // Reflection for tables
    reflowText: false,
    // Show section breaks
    showSectionPrefix: false,
    // Use unicode characters
    unescape: true,
    // Tab size for code blocks
    tab: 2
  })
)

export function renderMarkdown(text: string): string {
  try {
    // Parse markdown to terminal-formatted string
    const rendered = marked.parse(text, { async: false }) as string
    // Clean up extra newlines
    return rendered.replace(/\n{3,}/g, '\n\n').trim()
  } catch (error) {
    // If parsing fails, return original text
    return text
  }
}
