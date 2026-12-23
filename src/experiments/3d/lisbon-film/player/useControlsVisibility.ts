import { useEffect, useRef, useState } from 'react'
import type { FocusEvent, PointerEvent } from 'react'

const RESTING_DELAY = 2500

export function useControlsVisibility(isPlaying: boolean) {
  const [isAwake, setIsAwake] = useState(false)
  const [hasKeyboardFocus, setHasKeyboardFocus] = useState(false)
  const restTimerRef = useRef(0)
  const lastPointRef = useRef({ x: Number.NaN, y: Number.NaN })

  useEffect(() => () => window.clearTimeout(restTimerRef.current), [])

  const wake = () => {
    window.clearTimeout(restTimerRef.current)
    restTimerRef.current = window.setTimeout(() => setIsAwake(false), RESTING_DELAY)
    setIsAwake(true)
  }

  return {
    isShown: !isPlaying || isAwake || hasKeyboardFocus,
    wake,
    wakeOnMove({ clientX, clientY }: PointerEvent) {
      const { x, y } = lastPointRef.current
      lastPointRef.current = { x: clientX, y: clientY }
      if (x !== clientX || y !== clientY) wake()
    },
    focusHandlers: {
      onFocus: ({ target }: FocusEvent) => setHasKeyboardFocus(target.matches(':focus-visible')),
      onBlur: () => setHasKeyboardFocus(false),
    },
  }
}
