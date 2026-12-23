import { useRef } from 'react'
import type { PointerEvent } from 'react'
import type { FilmPlayback } from '../playback/filmPlayback'
import { FILM_SECONDS } from '../screenplay/timing'
import { clockText, spokenTime } from './clockText'
import { useFilmTime } from './filmTime'
import type { PlayerActions } from './playerActions'
import styles from './player.module.css'

const THUMB_WIDTH = 16

interface ScrubBarProps {
  playback: FilmPlayback
  actions: PlayerActions
}

const timeUnder = ({ clientX, currentTarget }: PointerEvent<HTMLElement>) => {
  const { left, width } = currentTarget.getBoundingClientRect()
  return ((clientX - left - THUMB_WIDTH / 2) / (width - THUMB_WIDTH)) * FILM_SECONDS
}

export default function ScrubBar({ playback, actions }: ScrubBarProps) {
  const sliderRef = useRef<HTMLInputElement>(null)
  const elapsedRef = useRef<HTMLSpanElement>(null)

  useFilmTime(playback, time => {
    const { current: slider } = sliderRef
    const { current: elapsed } = elapsedRef
    if (!slider || !elapsed) return
    slider.value = String(time)
    slider.style.setProperty('--played', String(time / FILM_SECONDS))
    const clock = clockText(time)
    if (elapsed.textContent === clock) return
    elapsed.textContent = clock
    slider.setAttribute('aria-valuetext', spokenTime(time))
  })

  const grab = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    actions.startScrubbing()
    actions.goTo(timeUnder(event))
  }

  const drag = (event: PointerEvent<HTMLElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) actions.goTo(timeUnder(event))
  }

  return (
    <>
      <p className={styles.clock}>
        <span ref={elapsedRef} className={styles.elapsed} />
        <span className={styles.total}>{clockText(FILM_SECONDS)}</span>
      </p>
      <div
        className={styles.scrubBar}
        onPointerDown={grab}
        onPointerMove={drag}
        onLostPointerCapture={actions.stopScrubbing}
      >
        <input
          ref={sliderRef}
          type="range"
          className={styles.slider}
          aria-label="Film position"
          min={0}
          max={FILM_SECONDS}
          step="any"
          defaultValue={0}
          onChange={({ target }) => actions.goTo(target.valueAsNumber)}
        />
      </div>
    </>
  )
}
