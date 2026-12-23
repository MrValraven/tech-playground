import { useEffect } from 'react'
import { FILM_SECONDS } from '../screenplay/timing'
import type { PlayerActions } from './playerActions'

const SKIP_SECONDS = 5
const FINE_SKIP_SECONDS = 1
const TYPING_PLACES = 'input:not([type="range"]), textarea, select, [contenteditable]:not([contenteditable="false"])'
const PRESSABLE = 'button, summary, [role="button"]'

interface PlayerKeysOptions {
  actions: PlayerActions
  toggleFullScreen: () => void
  onUse: () => void
}

export function usePlayerKeys({ actions, toggleFullScreen, onUse }: PlayerKeysOptions) {
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const { target, shiftKey } = event
      const key = event.key.toLowerCase()
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || !(target instanceof Element)) return
      if (target.closest(TYPING_PLACES) || (key === ' ' && target.closest(PRESSABLE))) return

      const stride = shiftKey ? FINE_SKIP_SECONDS : SKIP_SECONDS
      const isOnScrubBar = target.matches('input[type="range"]')
      const once = (act: () => void) => () => {
        if (!event.repeat) act()
      }
      const anytime: Record<string, () => void> = {
        ' ': once(actions.toggle),
        k: once(actions.toggle),
        f: once(toggleFullScreen),
      }
      const afterBeginning: Record<string, () => void> = {
        arrowleft: () => actions.skip(-stride),
        arrowright: () => actions.skip(stride),
        home: () => actions.goTo(0),
        end: () => actions.goTo(FILM_SECONDS),
        m: once(actions.toggleMute),
      }
      const onScrubBar: Record<string, () => void> = {
        arrowdown: () => actions.skip(-FINE_SKIP_SECONDS),
        arrowup: () => actions.skip(FINE_SKIP_SECONDS),
      }
      const act = anytime[key] ?? (actions.hasBegun() ? (afterBeginning[key] ?? (isOnScrubBar ? onScrubBar[key] : undefined)) : undefined)
      if (!act) return
      event.preventDefault()
      act()
      onUse()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [actions, toggleFullScreen, onUse])
}
