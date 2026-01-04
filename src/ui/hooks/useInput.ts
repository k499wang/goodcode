import { useCallback, useState } from 'react'

export function useInputHistory() {
  const [value, setValue] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)

  const submit = useCallback(() => {
    const text = value.trim()
    if (!text) return ''
    setHistory((prev) => [...prev, text])
    setHistoryIndex(-1)
    setValue('')
    return text
  }, [value])

  const back = useCallback(() => {
    setHistoryIndex((prev) => {
      const next = prev < 0 ? history.length - 1 : Math.max(prev - 1, 0)
      const nextValue = history[next] ?? ''
      setValue(nextValue)
      return next
    })
  }, [history])

  const forward = useCallback(() => {
    setHistoryIndex((prev) => {
      if (prev === -1) return -1
      const next = prev + 1
      if (next >= history.length) {
        setValue('')
        return -1
      }
      const nextValue = history[next] ?? ''
      setValue(nextValue)
      return next
    })
  }, [history])

  return {
    value,
    setValue,
    submit,
    historyBack: back,
    historyForward: forward
  }
}
