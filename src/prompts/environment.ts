import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

async function readPackageJson(cwd: string): Promise<{ name?: string; version?: string; scripts?: Record<string, string> }> {
  const filePath = path.join(cwd, 'package.json')
  try {
    const raw = await fs.readFile(filePath, 'utf8')
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

async function getGitStatus(cwd: string): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync('git', ['status', '--short', '--branch'], { cwd })
    return stdout.trim()
  } catch {
    return undefined
  }
}

export async function collectEnvironmentContext(cwd: string): Promise<string> {
  const lines: string[] = []
  lines.push(`Project root: ${cwd}`)
  lines.push(`Node.js: ${process.version}`)
  lines.push(`Platform: ${os.platform()} ${os.release()} (${os.arch()})`)

  const pkg = await readPackageJson(cwd)
  if (pkg.name) {
    const version = pkg.version ? `@${pkg.version}` : ''
    lines.push(`Package: ${pkg.name}${version}`)
  }

  if (pkg.scripts && Object.keys(pkg.scripts).length > 0) {
    const scripts = Object.keys(pkg.scripts).slice(0, 4)
    lines.push(`Key scripts: ${scripts.join(', ')}${Object.keys(pkg.scripts).length > scripts.length ? '...' : ''}`)
  }

  try {
    const entries = await fs.readdir(cwd, { withFileTypes: true })
    const directories = entries
      .filter((entry) => entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
    if (directories.length > 0) {
      const preview = directories.slice(0, 6)
      const remainder = directories.length - preview.length
      lines.push(`Top directories: ${preview.join(', ')}${remainder > 0 ? `, +${remainder} more` : ''}`)
    }
  } catch {
    // ignore internal errors
  }

  const gitStatus = await getGitStatus(cwd)
  if (gitStatus) {
    lines.push('Git status:')
    lines.push(gitStatus)
  } else {
    lines.push('Git status: unavailable (not a git repo or git not installed)')
  }

  return lines.join('\n')
}
