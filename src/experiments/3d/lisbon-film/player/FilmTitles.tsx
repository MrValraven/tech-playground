import { useRef } from 'react'
import type { RefObject } from 'react'
import type { FilmPlayback } from '../playback/filmPlayback'
import { eased } from '../screenplay/easing'
import { LAST_NOTE_ENDS } from '../screenplay/timing'
import { useFilmTime } from './filmTime'
import styles from './titles.module.css'

interface FilmTitlesProps {
  playback: FilmPlayback
  isPosterShown: boolean
}

function setPresence({ current: layer }: RefObject<HTMLElement | null>, presence: number) {
  if (!layer) return
  layer.style.opacity = presence.toFixed(3)
  layer.style.visibility = presence > 0 ? 'visible' : 'hidden'
}

export default function FilmTitles({ playback, isPosterShown }: FilmTitlesProps) {
  const openingRef = useRef<HTMLDivElement>(null)
  const mainTitleRef = useRef<HTMLDivElement>(null)
  const endCardRef = useRef<HTMLDivElement>(null)
  const endTitleRef = useRef<HTMLParagraphElement>(null)
  const endPlaceRef = useRef<HTMLParagraphElement>(null)

  useFilmTime(playback, time => {
    const hasBegun = !['poster', 'starting'].includes(playback.getState().phase)
    setPresence(openingRef, hasBegun ? 1 - eased(time, 0.1, 1.7) : 0)
    setPresence(mainTitleRef, eased(time, 3, 4.1) * (1 - eased(time, 5.5, 6.6)))
    setPresence(endCardRef, time >= LAST_NOTE_ENDS ? 1 : 0)
    setPresence(endTitleRef, eased(time, LAST_NOTE_ENDS, LAST_NOTE_ENDS + 1.3))
    setPresence(endPlaceRef, eased(time, LAST_NOTE_ENDS + 0.6, LAST_NOTE_ENDS + 1.9))
  })

  return (
    <div className={styles.titles} hidden={isPosterShown}>
      <div ref={openingRef} className={styles.black} />
      <div ref={mainTitleRef} className={styles.mainTitle}>
        <p className={styles.title}>The Red Shawl</p>
      </div>
      <div ref={endCardRef} className={`${styles.black} ${styles.endCard}`}>
        <p ref={endTitleRef} className={styles.title}>
          The Red Shawl
        </p>
        <p ref={endPlaceRef} className={styles.place}>
          Alfama, Lisbon
        </p>
      </div>
    </div>
  )
}
