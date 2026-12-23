import { MathUtils } from 'three'
import { STEP_DURATION } from './marbleMachine'
import type { MarbleMachine } from './marbleMachine'

const LONGEST_FRAME = 0.1
const PACE = 1.35
const MAXIMUM_STEPS = 36

export interface MarblePlayback {
  machine: MarbleMachine
  blend: number
  rate: number
  pendingSeconds: number
}

export const createPlayback = (machine: MarbleMachine): MarblePlayback => ({
  machine,
  blend: 1,
  rate: 1,
  pendingSeconds: 0,
})

export function advancePlayback(playback: MarblePlayback, frameSeconds: number, speed: number) {
  const elapsed = Math.min(frameSeconds, LONGEST_FRAME)
  playback.rate = MathUtils.damp(playback.rate, speed, 6, elapsed)
  playback.pendingSeconds += elapsed * playback.rate * PACE
  let stepCount = 0
  while (playback.pendingSeconds >= STEP_DURATION && stepCount < MAXIMUM_STEPS) {
    playback.machine.step()
    playback.pendingSeconds -= STEP_DURATION
    stepCount += 1
  }
  if (stepCount === MAXIMUM_STEPS) playback.pendingSeconds = 0
  playback.blend = Math.min(1, playback.pendingSeconds / STEP_DURATION)
}
