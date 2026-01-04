import { useInput } from 'ink'

interface KeyboardHandlers {
  onCancel: () => void
  onClear: () => void
  onToggleThinking: () => void
  onHistoryBack: () => void
  onHistoryForward: () => void
  disabled?: boolean
}

export function useKeyboard(handlers: KeyboardHandlers): void {
  useInput((input, key) => {
    if (handlers.disabled) return
    if (key.ctrlC || key.escape) {
      handlers.onCancel()
      return
    }
    if (key.ctrlL) {
      handlers.onClear()
      return
    }
    if (key.ctrlT) {
      handlers.onToggleThinking()
      return
    }
    if (key.upArrow) {
      handlers.onHistoryBack()
      return
    }
    if (key.downArrow) {
      handlers.onHistoryForward()
    }
    if (input === '') return
  })
}
