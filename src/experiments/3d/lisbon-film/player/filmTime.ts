import { useEffect, useSyncExternalStore } from 'react'
import type { FilmPlayback } from '../playback/filmPlayback'

function subscribeToFrames(notify: () => void) {
  let frame = requestAnimationFrame(function follow() {
    notify()
    frame = requestAnimationFrame(follow)
  })
  return () => cancelAnimationFrame(frame)
}

export function useFilmTime(playback: FilmPlayback, show: (time: number) => void) {
  useEffect(() => {
    let shownTime = Number.NaN
    const follow = () => {
      const time = playback.peek()
      if (time === shownTime) return
      shownTime = time
      show(time)
    }
    follow()
    return subscribeToFrames(follow)
  }, [playback, show])
}

export const useFilmMoment = (isMoment: () => boolean) => useSyncExternalStore(subscribeToFrames, isMoment)
