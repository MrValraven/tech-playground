import { MathUtils } from 'three'

export const SHUTTER_CYCLE_SECONDS = 2.6

export function releasePressAt(time: number) {
  return MathUtils.smoothstep(time, 0, 0.14) - MathUtils.smoothstep(time, 0.55, 0.8)
}

export function firstCurtainOpeningAt(time: number) {
  return MathUtils.smoothstep(time, 0.16, 0.62) - MathUtils.smoothstep(time, 1.9, 2.5)
}

export function secondCurtainClosingAt(time: number) {
  return MathUtils.smoothstep(time, 0.95, 1.41) - MathUtils.smoothstep(time, 1.95, 2.55)
}
