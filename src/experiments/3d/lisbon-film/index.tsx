import { useEffect, useState } from 'react'
import { createFilmPlayback } from './playback/filmPlayback'
import FilmPlayer from './player/FilmPlayer'
import FilmStage from './stage/FilmStage'

export default function RedShawl() {
  const [playback] = useState(createFilmPlayback)

  useEffect(() => {
    playback.enter()
    return () => playback.leave()
  }, [playback])

  return (
    <FilmPlayer playback={playback}>
      <FilmStage playback={playback} />
    </FilmPlayer>
  )
}
