import type { CommandOutcome } from './types.js'

export function exitCommand(): CommandOutcome {
  return { type: 'exit' }
}
