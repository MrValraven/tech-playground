import { use, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { MouseEvent, PointerEvent, ReactNode } from 'react'
import { FiArrowLeft } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { SceneReadyContext } from '../../../../components/page/sceneReadyContext'
import type { FilmPlayback } from '../playback/filmPlayback'
import { useFilmMoment } from './filmTime'
import FilmTitles from './FilmTitles'
import Notice from './Notice'
import { createPlayerActions } from './playerActions'
import PlayerControls from './PlayerControls'
import Poster from './Poster'
import { POSTER_TIME } from './posterMoment'
import ReplayCard from './ReplayCard'
import SoundWait from './SoundWait'
import { useControlsVisibility } from './useControlsVisibility'
import { useFullScreen } from './useFullScreen'
import { usePauseWhenHidden } from './usePauseWhenHidden'
import { usePlayerKeys } from './usePlayerKeys'
import styles from './player.module.css'

interface FilmPlayerProps {
  playback: FilmPlayback
  children: ReactNode
}

export default function FilmPlayer({ playback, children }: FilmPlayerProps) {
  const markSceneReady = use(SceneReadyContext)
  const state = useSyncExternalStore(playback.subscribe, playback.getState)
  const [actions] = useState(() => createPlayerActions(playback))
  const [isPictureReady, setIsPictureReady] = useState(false)
  const playerRef = useRef<HTMLElement>(null)
  const isRevealingTapRef = useRef(false)

  const { phase } = state
  const hasBegun = useSyncExternalStore(playback.subscribe, actions.hasBegun)
  const isOnPosterTime = useFilmMoment(() => playback.peek() === POSTER_TIME)
  const isPosterShown = !hasBegun && isOnPosterTime
  const { isShown, wake, wakeOnMove, focusHandlers } = useControlsVisibility(phase === 'playing')
  const { fullScreenProblem, ...fullScreen } = useFullScreen(playerRef)

  const wakeAfterBeginning = () => {
    if (hasBegun) wake()
  }

  usePauseWhenHidden(playback)
  usePlayerKeys({ actions, toggleFullScreen: fullScreen.toggleFullScreen, onUse: wakeAfterBeginning })

  useEffect(() => playback.seek(POSTER_TIME), [playback])

  const revealPicture = () => {
    setIsPictureReady(true)
    markSceneReady()
  }

  const touchPlayer = ({ pointerType }: PointerEvent) => {
    isRevealingTapRef.current = pointerType === 'touch' && !isShown
    wakeAfterBeginning()
  }

  const pressPicture = () => {
    if (!isRevealingTapRef.current) actions.toggle()
  }

  const keepFocusOffButtons = (event: MouseEvent) => {
    if (!(event.target instanceof Element) || !event.target.closest('button, input')) return
    event.preventDefault()
    if (!playerRef.current?.contains(document.activeElement)) playerRef.current?.focus({ preventScroll: true })
  }

  const focusPlayer = () => playerRef.current?.focus({ preventScroll: true })

  const beginFilm = () => {
    void actions.begin()
    focusPlayer()
  }

  const playAgain = () => {
    actions.replay()
    focusPlayer()
  }

  return (
    <section
      ref={playerRef}
      tabIndex={-1}
      aria-label="The Red Shawl, film player"
      className={styles.player}
      data-ready={isPictureReady}
      data-resting={hasBegun && !isShown}
      onPointerMove={hasBegun ? wakeOnMove : undefined}
      onPointerDown={touchPlayer}
      onMouseDown={keepFocusOffButtons}
    >
      <div className={styles.picture} onClick={pressPicture}>
        <SceneReadyContext value={revealPicture}>{children}</SceneReadyContext>
        <FilmTitles playback={playback} isPosterShown={isPosterShown} />
      </div>
      <div className={styles.cards}>
        <ReplayCard isShown={phase === 'ended'} onReplay={playAgain} />
        <SoundWait isWaiting={state.isWaitingForSound} />
      </div>
      <Poster isShown={isPosterShown} isOpening={phase !== 'poster'} isPreparing={phase === 'starting'} onPlay={beginFilm} />
      <Link to="/" className={styles.wayBack} data-shown={isShown} aria-label="Back to the playground" {...focusHandlers}>
        <FiArrowLeft aria-hidden="true" />
      </Link>
      <Notice message={fullScreenProblem ?? state.soundProblem} />
      <PlayerControls
        playback={playback}
        state={state}
        actions={actions}
        isShown={hasBegun && isShown}
        isAvailable={hasBegun}
        fullScreen={fullScreen}
        focusHandlers={focusHandlers}
      />
    </section>
  )
}
