import { MusicProblem } from './musicProblem'
import { openSession } from './session'
import type { MusicSession } from './session'

const FADE_IN_SECONDS = 1
const FADE_OUT_SECONDS = 0.5
const LEAVING_FADE_SECONDS = 0.06
const CLOSING_MARGIN_SECONDS = 0.06

interface PlayerState {
  isOn: boolean
  problem: string | null
}

export function createMusicPlayer() {
  const listeners = new Set<() => void>()
  let state: PlayerState = { isOn: false, problem: null }
  let session: MusicSession | null = null
  let closingTimer: number | undefined

  const publish = (nextState: PlayerState) => {
    state = nextState
    listeners.forEach(notify => notify())
  }

  const closeSession = () => {
    window.clearTimeout(closingTimer)
    session?.close()
    session = null
  }

  const fail = (cause: unknown) => {
    closeSession()
    publish({ isOn: false, problem: cause instanceof MusicProblem ? cause.message : `The music stopped: ${cause}` })
  }

  const begin = () => {
    window.clearTimeout(closingTimer)
    publish({ isOn: true, problem: null })
    if (session) {
      session.fadeTo(1, FADE_IN_SECONDS)
      return
    }
    try {
      const openedSession = openSession()
      session = openedSession
      openedSession.started.then(
        () => session === openedSession && openedSession.fadeTo(1, FADE_IN_SECONDS),
        cause => session === openedSession && fail(cause),
      )
    } catch (cause) {
      fail(cause)
    }
  }

  const end = (fadeSeconds: number) => {
    window.clearTimeout(closingTimer)
    publish({ isOn: false, problem: null })
    if (!session?.isAudible()) {
      closeSession()
      return
    }
    session.fadeTo(0, fadeSeconds)
    closingTimer = window.setTimeout(closeSession, (fadeSeconds + CLOSING_MARGIN_SECONDS) * 1000)
  }

  return {
    setIsOn: (isOn: boolean) => (isOn ? begin() : end(FADE_OUT_SECONDS)),
    leave: () => end(LEAVING_FADE_SECONDS),
    getState: () => state,
    subscribe: (notify: () => void) => {
      listeners.add(notify)
      return () => {
        listeners.delete(notify)
      }
    },
  }
}
