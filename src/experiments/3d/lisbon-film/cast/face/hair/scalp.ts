import { Vector3 } from 'three'
import type { FacePlan } from '../plans/facePlan'
import { createCurve } from '../sculpt/forms'
import type { Point } from '../sculpt/forms'
import type { Skull } from '../sculpt/skull'

const EPSILON = 0.012
const BANDS = 40

export function createScalp(plan: FacePlan, skull: Skull) {
  const hairlineHeight = createCurve(plan.hairline)
  const spot: Point = [0, 0, 0]
  const alongLevel = new Vector3()
  const alongAngle = new Vector3()

  const pointAt = (angle: number, level: number, target: Vector3) => target.fromArray(skull.pointAt(angle, Math.min(1, level), spot))

  function rootLevel(angle: number) {
    const height = hairlineHeight(Math.abs(angle))
    let low = -0.3
    let high = 0.98
    for (let round = 0; round < 14; round++) {
      const middle = (low + high) / 2
      if (skull.pointAt(angle, middle, spot)[1] < height) low = middle
      else high = middle
    }
    return (low + high) / 2
  }

  const roots = Array.from({ length: 129 }, (_, index) => rootLevel((index / 128) * Math.PI))
  const rootAt = (angle: number) => {
    const share = (Math.min(Math.PI, Math.abs(angle)) / Math.PI) * 128
    const lower = Math.min(127, Math.floor(share))
    return roots[lower] + (roots[lower + 1] - roots[lower]) * (share - lower)
  }

  function normalAt(angle: number, level: number, target: Vector3) {
    const safeLevel = Math.min(0.985, level)
    pointAt(angle, safeLevel + EPSILON, alongLevel).sub(pointAt(angle, safeLevel - EPSILON, target))
    pointAt(angle + EPSILON, safeLevel, alongAngle).sub(pointAt(angle - EPSILON, safeLevel, target))
    return target.crossVectors(alongAngle, alongLevel).normalize()
  }

  const bands = Array.from({ length: BANDS + 1 }, () => 0)
  const corner = new Vector3()
  for (let band = 0; band < BANDS; band++) {
    let area = 0
    for (let turn = 0; turn < 12; turn++) {
      const angle = ((turn + 0.5) / 12) * Math.PI
      const root = rootAt(angle)
      const level = root + (0.99 - root) * (band / BANDS)
      const next = root + (0.99 - root) * ((band + 1) / BANDS)
      pointAt(angle, level, corner)
      const rise = pointAt(angle, next, alongLevel).distanceTo(corner)
      area += rise * pointAt(angle + 0.05, level, alongAngle).distanceTo(corner)
    }
    bands[band + 1] = bands[band] + area
  }

  function climbAt(areaShare: number) {
    const target = areaShare * bands[BANDS]
    let band = 0
    while (band < BANDS - 1 && bands[band + 1] < target) band++
    return (band + (target - bands[band]) / (bands[band + 1] - bands[band])) / BANDS
  }

  return { pointAt, normalAt, rootAt, climbAt }
}

export type Scalp = ReturnType<typeof createScalp>
