import { useCallback, useEffect, useRef, useState } from 'react'

export type CopyState = 'idle' | 'copied' | 'failed'

/**
 * Copy text with a fallback for shells where the async clipboard API is
 * unavailable or denied (Electron can refuse it when the window is not
 * focused). Throws only when both paths fail, so callers can show a real
 * failure instead of a silent no-op.
 */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    return
  } catch {
    // Fall through to the selection-based path.
  }
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.top = '-1000px'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } finally {
    area.remove()
  }
  if (!ok) throw new Error('clipboard unavailable')
}

/**
 * Copy feedback for one small control: idle → copied/failed → idle. Timeouts
 * are cleared on unmount and on rapid re-copies so a stale reset never wins.
 */
export function useCopyFeedback(resetMs = 1600): {
  state: CopyState
  copy: (text: string) => Promise<void>
} {
  const [state, setState] = useState<CopyState>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clear = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current)
      timer.current = null
    }
  }, [])

  useEffect(() => clear, [clear])

  const copy = useCallback(
    async (text: string) => {
      clear()
      try {
        await copyText(text)
        setState('copied')
      } catch {
        setState('failed')
      }
      timer.current = setTimeout(() => {
        timer.current = null
        setState('idle')
      }, resetMs)
    },
    [clear, resetMs]
  )

  return { state, copy }
}
