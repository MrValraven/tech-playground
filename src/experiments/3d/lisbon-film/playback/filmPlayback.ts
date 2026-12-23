import { FILM_SECONDS } from '../screenplay/timing'
import { createSilenceWatch } from './silenceWatch'
import { explainSilence, outputStopped, soundtrackFailed } from './soundProblem'
import { openSpeaker } from './speaker'
import type { Speaker } from './speaker'
import { prepareSoundtrack } from './soundtrack'
import type { Soundtrack } from './soundtrack'

const LARGEST_DRIFT = 0.025
const NOTICED_JUMP = 0.12
const CORRECTION_RATE = 2
const MILLISECONDS = 1000

export interface PlaybackState {
  phase: 'poster' | 'starting' | 'playing' | 'paused' | 'ended'
  isMuted: boolean
  isWaitingForSound: boolean
  soundProblem: string | null
}

const posterState: PlaybackState = { phase: 'poster', isMuted: false, isWaitingForSound: false, soundProblem: null }

export function createFilmPlayback() {
  const listeners = new Set<() => void>()
  const silenceWatch = createSilenceWatch()
  let state = posterState
  let speaker: Speaker | null = null
  let soundtrack: Soundtrack | null = null
  let filmTime = 0
  let readAt = 0
  let visit = new AbortController()
  let releaseTimer: number | undefined
  let startWhenReady: (() => void) | null = null

  const publish = (change: Partial<PlaybackState>) => {
    const isChanged = (Object.keys(change) as (keyof PlaybackState)[]).some(key => change[key] !== state[key])
    if (!isChanged) return
    state = { ...state, ...change }
    listeners.forEach(notify => notify())
  }

  const playSilently = (cause: unknown) => {
    speaker?.close()
    speaker = null
    readAt = performance.now()
    publish({ soundProblem: explainSilence(cause), isWaitingForSound: false })
    startWhenReady?.()
  }

  const begin = () => {
    readAt = performance.now()
    if (!speaker || !soundtrack) return
    silenceWatch.restart()
    soundtrack.want(filmTime)
    const isReady = soundtrack.hasLead(filmTime)
    if (isReady) speaker.play(soundtrack.sections, filmTime)
    else speaker.stop()
    publish({ isWaitingForSound: !isReady })
  }

  const onSectionReady = () => {
    if (!soundtrack) return
    if (state.phase === 'starting') startWhenReady?.()
    if (state.phase !== 'playing' || !speaker) return
    if (speaker.isPlaying() ? !speaker.extend(soundtrack.sections) : soundtrack.hasLead(filmTime)) begin()
  }

  const onSoundtrackFailure = (cause: unknown) => {
    if (speaker) playSilently(soundtrackFailed(cause))
  }

  const enter = () => {
    window.clearTimeout(releaseTimer)
    visit = new AbortController()
    soundtrack ??= prepareSoundtrack({ onSectionReady, onFailure: onSoundtrackFailure })
  }

  const leadIsReady = (startsAt: number) =>
    new Promise<void>(resolve => {
      startWhenReady = () => {
        soundtrack?.want(startsAt)
        if (speaker && soundtrack && !soundtrack.hasLead(startsAt)) return
        startWhenReady = null
        resolve()
      }
      startWhenReady()
    })

  const openSound = async (startsAt: number) => {
    try {
      speaker = openSpeaker(playSilently)
      speaker.setIsMuted(state.isMuted)
      const failure = soundtrack?.getFailure()
      if (failure) throw soundtrackFailed(failure.cause)
      await Promise.all([speaker.unlocked, leadIsReady(startsAt)])
    } catch (cause) {
      if (!visit.signal.aborted) playSilently(cause)
    }
  }

  const open = async (startsAt: number) => {
    if (state.phase !== 'poster') return
    const { signal } = visit
    publish({ phase: 'starting' })
    await openSound(startsAt)
    if (!signal.aborted) publish({ phase: 'paused' })
  }

  const play = () => {
    if (state.phase !== 'paused' && state.phase !== 'ended') return
    if (state.phase === 'ended') filmTime = 0
    begin()
    publish({ phase: 'playing' })
  }

  const pause = () => {
    if (state.phase !== 'playing') return
    speaker?.stop()
    publish({ phase: 'paused', isWaitingForSound: false })
  }

  const seek = (time: number) => {
    filmTime = Math.min(FILM_SECONDS, Math.max(0, time))
    if (state.phase === 'playing') begin()
    else if (state.phase === 'ended') publish({ phase: 'paused' })
  }

  const followSound = (elapsed: number) => {
    const heard = speaker?.heardFilmTime()
    if (!speaker || !heard) return
    const health = silenceWatch.check(speaker.currentTime(), elapsed)
    if (health === 'stopped') return playSilently(outputStopped())
    if (health === 'asleep') speaker.awaken()
    if (!heard.hasBegun) return
    const predicted = filmTime + elapsed
    const eased = predicted + (heard.time - predicted) * Math.min(1, elapsed * CORRECTION_RATE)
    const near = Math.min(heard.until, heard.time + LARGEST_DRIFT, Math.max(heard.time - LARGEST_DRIFT, eased))
    filmTime = near < filmTime - NOTICED_JUMP ? near : Math.max(filmTime, near)
    if (heard.time >= heard.until && heard.until < FILM_SECONDS) begin()
  }

  const now = () => {
    const elapsed = (performance.now() - readAt) / MILLISECONDS
    readAt = performance.now()
    if (state.phase !== 'playing') return filmTime
    if (speaker) followSound(elapsed)
    else filmTime += elapsed
    if (filmTime >= FILM_SECONDS) {
      filmTime = FILM_SECONDS
      speaker?.stop()
      publish({ phase: 'ended' })
    }
    return filmTime
  }

  const releaseSoundtrack = () => {
    soundtrack?.release()
    soundtrack = null
  }

  const leave = () => {
    visit.abort()
    startWhenReady = null
    speaker?.close()
    speaker = null
    filmTime = 0
    publish({ ...posterState, isMuted: state.isMuted })
    releaseTimer = window.setTimeout(releaseSoundtrack, 0)
  }

  return {
    enter,
    open,
    play,
    pause,
    seek,
    now,
    leave,
    peek: () => filmTime,
    setIsMuted(isMuted: boolean) {
      speaker?.setIsMuted(isMuted)
      publish({ isMuted })
    },
    getState: () => state,
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => {
        listeners.delete(notify)
      }
    },
  }
}

export type FilmPlayback = ReturnType<typeof createFilmPlayback>
