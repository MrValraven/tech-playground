import { FiPlay } from 'react-icons/fi'
import { FILM_SECONDS } from '../screenplay/timing'
import { lengthText } from './clockText'
import styles from './poster.module.css'

interface PosterProps {
  isShown: boolean
  isOpening: boolean
  isPreparing: boolean
  onPlay: () => void
}

export default function Poster({ isShown, isOpening, isPreparing, onPlay }: PosterProps) {
  return (
    <div className={styles.poster} data-shown={isShown} data-opening={isOpening} data-preparing={isPreparing} inert={!isShown}>
      <div className={styles.curtain} />
      <div className={styles.words}>
        <h1 className={styles.title}>
          <span>The</span> <span>Red</span> <span>Shawl</span>
        </h1>
        <div className={styles.detailsPlace}>
          <p className={styles.details}>
            A short film with sound, <span className={styles.length}>{lengthText(FILM_SECONDS)}</span>
            <span className={styles.motionNote}>Contains moving camera shots</span>
          </p>
          <p className={styles.preparing} role="status">
            {isPreparing ? 'Preparing the sound' : ''}
          </p>
        </div>
        <button
          type="button"
          className={styles.playButton}
          aria-label={isOpening ? 'Preparing the sound' : 'Play'}
          aria-disabled={isOpening}
          onClick={onPlay}
        >
          <FiPlay aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
