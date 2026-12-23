import type { Expression } from './face'
import { clamp, mix, smooth } from './sculpt/forms'

const RESTING_UPPER = 0.25
const RESTING_LOWER = 0.35

export function createLidPose() {
  const pose = { upper: 0, lower: 0 }
  let smile = 0
  let sorrow = 0
  let wonder = 0
  let pitch = 0
  let sideways = 0
  let closed = 0

  return {
    express(expression: Expression) {
      ;({ smile, sorrow, wonder } = expression)
    },
    follow(gazeYaw: number, gazePitch: number) {
      pitch = gazePitch
      sideways = smooth(0.18, 0.6, Math.abs(gazeYaw))
    },
    close(share: number) {
      closed = clamp(share)
    },
    read() {
      const upperRest = clamp(pitch > 0 ? pitch * 1.25 : pitch * 0.75, -0.3, 0.6) + RESTING_UPPER + smile * 0.06 + sorrow * 0.2 - wonder * 0.5 + sideways * 0.1
      const lowerRest = clamp(-pitch * 0.9, -0.7, 0.35) + RESTING_LOWER + smile * 1.9 + sorrow * 0.15 - wonder * 0.45 + sideways * 0.2
      pose.upper = mix(clamp(upperRest, -0.45, 0.92), 1, closed)
      pose.lower = mix(Math.min(lowerRest, 2.4), 1, closed)
      return pose
    },
  }
}
