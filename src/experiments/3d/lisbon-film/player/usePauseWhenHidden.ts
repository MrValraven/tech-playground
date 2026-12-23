import { useEffect } from 'react'
import type { FilmPlayback } from '../playback/filmPlayback'

export function usePauseWhenHidden(playback: FilmPlayback) {
  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.hidden) playback.pause()
    }
    const stopListening = playback.subscribe(pauseWhenHidden)
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => {
      stopListening()
      document.removeEventListener('visibilitychange', pauseWhenHidden)
    }
  }, [playback])
}
