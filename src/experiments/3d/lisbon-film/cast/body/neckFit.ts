import type { Physique } from '../../../alfama-tram/people/physique'
import type { FacePlan } from '../face/plans/facePlan'
import { createSkull } from '../face/sculpt/skull'
import type { Knot } from './tailoring/curves'
import type { TorsoKnots } from './tailoring/torsoShape'

const COLLAR_LEVEL = -0.21
export const HEAD_SETTLE = 0.008

export interface NeckFit {
  side: number
  front: number
  back: number
}

export function measureNeck({ headHeight, scale }: Physique, plan: FacePlan): NeckFit {
  const { sideX, frontZ, backZ } = createSkull(plan).ringAt(COLLAR_LEVEL)
  const size = headHeight / scale
  return { side: sideX * size, front: frontZ * size, back: -backZ * size }
}

const depthAt = (knots: TorsoKnots) => knots.depth?.at(-1)?.[1] ?? 0

export function fitToNeck(knots: TorsoKnots, neck: NeckFit, { scale, girth }: Physique, height: number, room: number, spread: number): TorsoKnots {
  const depth = depthAt(knots)
  const closing = (reach: number): Knot[] => [
    [height - 0.014, ((reach + room + spread) * scale) / girth],
    [height, ((reach + room) * scale) / girth],
  ]
  return {
    ...knots,
    side: [...knots.side, ...closing(neck.side)],
    front: [...knots.front, ...closing(neck.front - depth)],
    back: [...knots.back, ...closing(neck.back + depth)],
  }
}
