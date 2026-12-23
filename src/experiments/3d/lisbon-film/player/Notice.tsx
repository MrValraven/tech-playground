import { useState } from 'react'
import { FiX } from 'react-icons/fi'
import styles from './player.module.css'

interface NoticeProps {
  message: string | null
}

export default function Notice({ message }: NoticeProps) {
  const [dismissedMessage, setDismissedMessage] = useState<string | null>(null)
  const isShown = message !== null && message !== dismissedMessage

  return (
    <div className={styles.noticePlace} role="status">
      {isShown && (
        <div className={styles.notice}>
          <p>{message}</p>
          <button type="button" aria-label="Dismiss this message" onClick={() => setDismissedMessage(message)}>
            <FiX aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
