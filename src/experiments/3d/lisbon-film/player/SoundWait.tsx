import styles from './titles.module.css'

interface SoundWaitProps {
  isWaiting: boolean
}

export default function SoundWait({ isWaiting }: SoundWaitProps) {
  return (
    <div className={styles.soundWait} data-waiting={isWaiting} role="status">
      <p>{isWaiting ? 'Preparing the sound for this moment' : ''}</p>
    </div>
  )
}
