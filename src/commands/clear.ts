import type { CommandOutcome } from './types.js'

export function clearCommand(): CommandOutcome {
  return { type: 'clear' }
}
