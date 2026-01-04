export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface Logger {
  debug: (message: string) => void
  info: (message: string) => void
  warn: (message: string) => void
  error: (message: string) => void
}

export function createLogger(debugEnabled: boolean): Logger {
  const log = (level: LogLevel, message: string) => {
    if (level === 'debug' && !debugEnabled) return
    const prefix = level.toUpperCase()
    process.stderr.write(`[${prefix}] ${message}\n`)
  }
  return {
    debug: (message) => log('debug', message),
    info: (message) => log('info', message),
    warn: (message) => log('warn', message),
    error: (message) => log('error', message)
  }
}
