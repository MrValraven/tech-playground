import type { FocusEventHandler } from 'react'
import { FiMaximize, FiMinimize, FiPause, FiPlay, FiRotateCcw, FiVolume2, FiVolumeX } from 'react-icons/fi'
import type { FilmPlayback, PlaybackState } from '../playback/filmPlayback'
import type { PlayerActions } from './playerActions'
import ScrubBar from './ScrubBar'
import styles from './player.module.css'

interface PlayerControlsProps {
  playback: FilmPlayback
  state: PlaybackState
  actions: PlayerActions
  isShown: boolean
  isAvailable: boolean
  fullScreen: { isAvailable: boolean; isFullScreen: boolean; toggleFullScreen: () => void }
  focusHandlers: { onFocus: FocusEventHandler; onBlur: FocusEventHandler }
}

export default function PlayerControls({ playback, state, actions, isShown, isAvailable, fullScreen, focusHandlers }: PlayerControlsProps) {
  const { phase, isMuted, soundProblem } = state
  const isPlaying = phase === 'playing'
  const isSilent = isMuted || soundProblem !== null
  const PlayIcon = isPlaying ? FiPause : FiPlay
  const VolumeIcon = isSilent ? FiVolumeX : FiVolume2
  const ScreenIcon = fullScreen.isFullScreen ? FiMinimize : FiMaximize

  return (
    <div className={styles.controls} data-shown={isShown} inert={!isAvailable} role="group" aria-label="Film controls" {...focusHandlers}>
      <button type="button" className={styles.playButton} aria-label={isPlaying ? 'Pause' : 'Play'} onClick={actions.toggle}>
        <PlayIcon aria-hidden="true" />
      </button>
      <ScrubBar playback={playback} actions={actions} />
      <div className={styles.tools}>
        <button type="button" aria-label="Play from the beginning" onClick={actions.replay}>
          <FiRotateCcw aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={soundProblem ? 'The film has no sound' : isMuted ? 'Turn the sound on' : 'Mute'}
          disabled={soundProblem !== null}
          onClick={actions.toggleMute}
        >
          <VolumeIcon aria-hidden="true" />
        </button>
        {fullScreen.isAvailable && (
          <button
            type="button"
            aria-label={fullScreen.isFullScreen ? 'Leave full screen' : 'Full screen'}
            onClick={fullScreen.toggleFullScreen}
          >
            <ScreenIcon aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
