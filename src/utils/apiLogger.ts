import fs from 'node:fs/promises'
import path from 'node:path'

function getLogDir(): string {
  return path.resolve(process.cwd(), 'logs')
}

async function ensureLogDir(): Promise<void> {
  await fs.mkdir(getLogDir(), { recursive: true })
}

export interface ApiLogEntry {
  timestamp: string
  type: 'request' | 'response'
  label: string
  model?: string
  payload: unknown
  meta?: Record<string, unknown>
}

export async function appendApiLog(entry: ApiLogEntry): Promise<void> {
  try {
    await ensureLogDir()
    const fileName = `${entry.label}-${new Date().toISOString().slice(0, 10)}.log`
    const filePath = path.join(getLogDir(), fileName)
    const line = JSON.stringify(entry)
    await fs.appendFile(filePath, `${line}\n`, 'utf8')
  } catch {
    // swallow logging errors
  }
}
