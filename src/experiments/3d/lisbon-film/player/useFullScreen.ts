import { useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'

function subscribe(notify: () => void) {
  document.addEventListener('fullscreenchange', notify)
  return () => document.removeEventListener('fullscreenchange', notify)
}

const isAnythingFullScreen = () => Boolean(document.fullscreenElement)

export function useFullScreen(elementRef: RefObject<HTMLElement | null>) {
  const isFullScreen = useSyncExternalStore(subscribe, isAnythingFullScreen)
  const [fullScreenProblem, setFullScreenProblem] = useState<string | null>(null)
  const isAvailable = document.fullscreenEnabled === true

  const explain = (cause: unknown) => {
    const reason = cause instanceof Error && cause.message ? cause.message : String(cause)
    setFullScreenProblem(`Full screen did not open. The browser answered: ${reason}`)
  }

  const toggleFullScreen = () => {
    if (!isAvailable) return
    setFullScreenProblem(null)
    const change = document.fullscreenElement ? document.exitFullscreen() : elementRef.current?.requestFullscreen()
    change?.catch(explain)
  }

  return { isAvailable, isFullScreen, toggleFullScreen, fullScreenProblem }
}
