import type { Vector3, Vector3Tuple } from 'three'
import { clamp } from '../../screenplay/easing'

export type Course = (seconds: number, target: Vector3) => Vector3

export function courseAlong(points: readonly Vector3Tuple[], startsAt: number, interval: number): Course {
  const lastSpan = points.length - 4
  return (seconds, target) => {
    const reached = (seconds - startsAt) / interval
    const span = clamp(Math.floor(reached), 0, lastSpan)
    const share = clamp(reached - span, 0, 1)
    const squared = share * share
    const cubed = squared * share
    const before = (1 - share) ** 3 / 6
    const from = (3 * cubed - 6 * squared + 4) / 6
    const to = (-3 * cubed + 3 * squared + 3 * share + 1) / 6
    const after = cubed / 6
    const along = (axis: 0 | 1 | 2) => points[span][axis] * before + points[span + 1][axis] * from + points[span + 2][axis] * to + points[span + 3][axis] * after
    return target.set(along(0), along(1), along(2))
  }
}
