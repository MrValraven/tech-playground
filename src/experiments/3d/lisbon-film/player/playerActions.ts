import type { FilmPlayback } from '../playback/filmPlayback'
import { FILM_SECONDS } from '../screenplay/timing'
import { CURTAIN_SECONDS } from './posterMoment'

export function createPlayerActions(playback: FilmPlayback) {
  let isOpening = false
  let isScrubbing = false
  let shouldResume = false

  const hasBegun = () => !isOpening && !['poster', 'starting'].includes(playback.getState().phase)

  const playFrom = (time: number) => {
    playback.seek(time)
    playback.play()
  }

  const begin = async () => {
    if (isOpening || playback.getState().phase !== 'poster') return
    isOpening = true
    const curtainClosed = new Promise(resolve => window.setTimeout(resolve, CURTAIN_SECONDS * 1000))
    await Promise.all([curtainClosed, playback.open(0)])
    isOpening = false
    if (playback.getState().phase === 'paused') playFrom(0)
  }

  const resume = () => {
    if (playback.peek() >= FILM_SECONDS) playFrom(0)
    else playback.play()
  }

  const goTo = (time: number) => {
    const isStayingAtEnd = playback.getState().phase === 'ended' && time >= FILM_SECONDS
    if (hasBegun() && !isStayingAtEnd) playback.seek(time)
  }

  return {
    hasBegun,
    begin,
    goTo,
    toggle() {
      if (isScrubbing) return
      if (!hasBegun()) void begin()
      else if (playback.getState().phase === 'playing') playback.pause()
      else resume()
    },
    replay() {
      if (hasBegun()) playFrom(0)
    },
    skip: (seconds: number) => goTo(playback.peek() + seconds),
    toggleMute: () => playback.setIsMuted(!playback.getState().isMuted),
    startScrubbing() {
      if (!hasBegun() || isScrubbing) return
      isScrubbing = true
      shouldResume = playback.getState().phase === 'playing'
      playback.pause()
    },
    stopScrubbing() {
      if (!isScrubbing) return
      isScrubbing = false
      if (shouldResume) playback.play()
    },
  }
}

export type PlayerActions = ReturnType<typeof createPlayerActions>
