import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Euler, MathUtils } from 'three'
import type { Group } from 'three'
import type { RefObject } from 'react'
import { breezeUniforms } from './breeze'
import { poseUniforms } from './pose'

interface FigureMotionProps {
  breeze: number
  outwardGaze?: number
  rightEyeRef: RefObject<Group | null>
  leftEyeRef: RefObject<Group | null>
}

const headEuler = new Euler(0, 0, 0, 'YXZ')
const BLINK_SECONDS = 0.24
const RESTING_LID = 0.03
const CONVERGING_GAZE = -0.022

function blinkCurve(progress: number) {
  if (progress <= 0 || progress >= 1) return 0
  return progress < 0.35 ? MathUtils.smoothstep(progress, 0, 0.35) : 1 - MathUtils.smoothstep(progress, 0.42, 1)
}

export default function FigureMotion({ breeze, outwardGaze = CONVERGING_GAZE, rightEyeRef, leftEyeRef }: FigureMotionProps) {
  const motionRef = useRef({
    clock: 0,
    headYaw: 0,
    headPitch: 0,
    gazeYaw: 0,
    gazePitch: 0,
    dartYaw: 0,
    dartPitch: 0,
    nextDart: 1.2,
    blinkStart: 1.6,
    nextBlink: 4,
  })

  useFrame(({ pointer }, delta) => {
    const motion = motionRef.current
    const elapsed = Math.min(delta, 0.05)
    motion.clock += elapsed
    const { clock } = motion

    if (clock > motion.nextDart) {
      motion.dartYaw = (Math.random() - 0.5) * 0.09
      motion.dartPitch = (Math.random() - 0.5) * 0.05
      motion.nextDart = clock + 0.7 + Math.random() * 2.4
    }
    if (clock > motion.nextBlink) {
      motion.blinkStart = clock
      motion.nextBlink = clock + (Math.random() < 0.14 ? 0.42 : 2.4 + Math.random() * 3.6)
    }

    const lookYaw = pointer.x * 0.34
    const lookPitch = -pointer.y * 0.17
    motion.gazeYaw = MathUtils.damp(motion.gazeYaw, lookYaw + motion.dartYaw, 16, elapsed)
    motion.gazePitch = MathUtils.damp(motion.gazePitch, lookPitch + motion.dartPitch, 16, elapsed)
    motion.headYaw = MathUtils.damp(motion.headYaw, lookYaw * 0.55, 2.2, elapsed)
    motion.headPitch = MathUtils.damp(motion.headPitch, lookPitch * 0.5, 2.2, elapsed)

    const breathing = Math.sin(clock * 1.35)
    poseUniforms.breath.value = 0.5 + 0.5 * breathing
    headEuler.set(
      motion.headPitch + Math.sin(clock * 0.53) * 0.008 - breathing * 0.004,
      motion.headYaw + Math.sin(clock * 0.31) * 0.018,
      -motion.headYaw * 0.18 + Math.sin(clock * 0.41 + 1) * 0.009 + 0.03,
    )
    poseUniforms.headQuaternion.value.setFromEuler(headEuler)

    const eyeYaw = MathUtils.clamp(motion.gazeYaw - motion.headYaw, -0.42, 0.42)
    const eyePitch = MathUtils.clamp(motion.gazePitch - motion.headPitch, -0.3, 0.3)
    if (rightEyeRef.current) rightEyeRef.current.rotation.set(eyePitch, eyeYaw - outwardGaze, 0)
    if (leftEyeRef.current) leftEyeRef.current.rotation.set(eyePitch, eyeYaw + outwardGaze, 0)
    poseUniforms.blink.value = blinkCurve((clock - motion.blinkStart) / BLINK_SECONDS)
    poseUniforms.lidFollow.value = MathUtils.clamp(RESTING_LID + eyePitch * 1.1, -0.15, 0.45)

    breezeUniforms.breezeTime.value += elapsed
    breezeUniforms.breezeStrength.value = MathUtils.damp(breezeUniforms.breezeStrength.value, breeze, 2, elapsed)
  }, -1)

  return null
}
