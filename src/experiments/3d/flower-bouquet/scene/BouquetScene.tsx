import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Matrix4, PerspectiveCamera, Raycaster, Vector2 } from 'three'
import { BREEZE_LOOP_SECONDS } from '../engine/breezeGlsl'
import { renderStage } from '../engine/renderStage'
import { createBouquetStage } from './bouquetStage'
import { frameBouquet } from './framing'
import { useSteadyFrameRate } from './useSteadyFrameRate'
import { useTurntable } from './useTurntable'

const LONGEST_STEP = 1 / 20
const STEP_SMOOTHING = 0.25
const DIRECTIONS_PER_FRAME = 6
const SWAY_EASE_RATE = 1.6
const SWAY_ANGLE = 0.2

interface BouquetSceneProps {
  breeze: number
  isSwaying: boolean
  isCardOut: boolean
  bloomRequest: number
  onReady: () => void
  onCardMoved: (isCardOut: boolean) => void
}

export function BouquetScene({ breeze, isSwaying, isCardOut, bloomRequest, onReady, onCardMoved }: BouquetSceneProps) {
  const camera = useThree((state) => state.camera)
  const canvas = useThree((state) => state.gl.domElement)
  const [{ stage, life }] = useState(() => createBouquetStage(2048))
  const age = useRef(0)
  const steadyStep = useRef(1 / 60)
  const swayShare = useRef(isSwaying ? 1 : 0)
  const trackFrame = useSteadyFrameRate()

  const turntable = useTurntable(canvas, (x, y) => {
    const bounds = canvas.getBoundingClientRect()
    const pointer = new Vector2(((x - bounds.left) / bounds.width) * 2 - 1, 1 - ((y - bounds.top) / bounds.height) * 2)
    const raycaster = new Raycaster()
    raycaster.setFromCamera(pointer, camera)
    const intoBouquet = new Matrix4().copy(stage.shared.turn.value).invert()
    const touched = life.touch(raycaster.ray.applyMatrix4(intoBouquet))
    if (touched === 'card') onCardMoved(life.cardFlight?.isOut ?? false)
  })

  useEffect(() => () => stage.dispose(), [stage])

  useEffect(() => {
    if (isCardOut) life.cardFlight?.bringOut()
    else life.cardFlight?.putBack()
  }, [life, isCardOut])

  useEffect(() => {
    if (bloomRequest > 0) life.openAgain()
  }, [life, bloomRequest])

  useFrame(({ gl }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return
    if (!stage.isBaked) {
      stage.bake(gl, DIRECTIONS_PER_FRAME)
      if (stage.isBaked) onReady()
      return
    }
    steadyStep.current += (Math.min(delta, LONGEST_STEP) - steadyStep.current) * STEP_SMOOTHING
    const seconds = steadyStep.current
    age.current += seconds
    swayShare.current += ((isSwaying ? 1 : 0) - swayShare.current) * (1 - Math.exp(-SWAY_EASE_RATE * seconds))
    turntable.step(seconds)
    const sway = Math.sin((age.current / (BREEZE_LOOP_SECONDS * 2)) * Math.PI * 2) * SWAY_ANGLE * swayShare.current
    const turn = turntable.angle + sway
    frameBouquet(camera, turntable.tilt)
    life.cardFlight?.step(seconds, camera, turn)
    life.step(seconds)
    renderStage(stage, gl, camera, {
      turn,
      breezeStrength: breeze,
      breezePhase: (age.current / BREEZE_LOOP_SECONDS) * Math.PI * 2,
    })
    if (!life.cardFlight?.isMoving) trackFrame(delta)
  }, 1)
  return null
}
