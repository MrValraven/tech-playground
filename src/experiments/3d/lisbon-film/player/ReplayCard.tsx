import { FiRotateCcw } from 'react-icons/fi'
import styles from './titles.module.css'

interface ReplayCardProps {
  isShown: boolean
  onReplay: () => void
}

export default function ReplayCard({ isShown, onReplay }: ReplayCardProps) {
  return (
    <div className={styles.replayCard} data-shown={isShown} inert={!isShown}>
      <div className={styles.lastingEndCard} aria-hidden="true">
        <p className={styles.title}>The Red Shawl</p>
        <p className={styles.place}>Alfama, Lisbon</p>
      </div>
      <button type="button" className={styles.roundButton} aria-label="Play again" onClick={onReplay}>
        <FiRotateCcw aria-hidden="true" />
      </button>
    </div>
  )
}
