import fs from 'node:fs'
import path from 'node:path'
import { run } from '../src/cli.js'

function loadEnv(): void {
  const envPath = path.join(process.cwd(), '.env')
  
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf-8')
    const lines = content.split('\n')
    
    for (const line of lines) {
      const trimmedLine = line.trim()
      
      if (trimmedLine && !trimmedLine.startsWith('#')) {
        const [key, ...valueParts] = trimmedLine.split('=')
        const value = valueParts.join('=').trim()
        
        if (key && value) {
          process.env[key.trim()] = value.replace(/^["']|["']$/g, '')
        }
      }
    }
  }
}

loadEnv()

run().catch((error) => {
  const message = error instanceof Error ? error.message : String(error)
  process.stderr.write(`corethink: ${message}\n`)
  process.exit(1)
})
