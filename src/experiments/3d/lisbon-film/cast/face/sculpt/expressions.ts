import type { FacePlan } from '../plans/facePlan'
import { bell, clamp, createCurve, distanceToPath, mix, patch, smooth } from './forms'
import type { Point } from './forms'

export const EXPRESSION_ORDER = ['smile', 'sorrow', 'wonder', 'browLift', 'mouthOpen'] as const
export type ExpressionName = (typeof EXPRESSION_ORDER)[number]

export interface SkinSpot {
  side: number
  y: number
  z: number
  lipStep: number
  lipAcross: number
  isLowerLip: boolean
}

const JAW_HINGE = { y: 0.35, z: -0.02 }
const JAW_SWING = 0.115

export function createExpressions(plan: FacePlan) {
  const { eye, mouth, cheek, brow } = plan
  const browHeight = createCurve(brow.height)
  const nearest = { distance: 0, side: 1, along: 0 }

  const aroundEye = (side: number, y: number) => {
    const reach = ((side - eye.x) / (eye.halfWidth * 1.08)) ** 2 + ((y - eye.y - 0.006) / (eye.upperHeight + 0.012)) ** 2
    return smooth(0.75, 2, reach)
  }

  const onBrow = (side: number, y: number, from: number, to: number) =>
    bell(y, browHeight(side) + 0.012, y > browHeight(side) ? 0.1 : 0.05) * smooth(to + 0.07, to - 0.03, side) * (from > 0 ? smooth(from - 0.05, from + 0.03, side) : 1) * aroundEye(side, y)

  function smile({ side, y, z }: SkinSpot, move: Point) {
    const corner = patch(side, y, mouth.halfWidth, mouth.y, 0.05, 0.05)
    const lips = patch(side, y, 0, mouth.y, 0.1, 0.045)
    const cornerRise = 0.04 - mouth.cornerLift
    const outward = clamp(side / mouth.halfWidth, 0, 1.2)
    const apple = patch(side, y, cheek.x, cheek.y - 0.005, 0.08, 0.07)
    const pouch = patch(side, y, eye.x, eye.y - eye.lowerHeight - 0.026, 0.085, 0.024)
    move[0] = 0.024 * corner + 0.016 * outward * lips + 0.012 * apple
    move[1] = cornerRise * corner + 0.004 * lips + 0.034 * apple + 0.009 * pouch * aroundEye(side, y)
    move[2] = -0.012 * corner - 0.005 * lips + 0.036 * apple + 0.014 * pouch
    const wing = patch(side, y, plan.nose.wingX, plan.nose.wingY, 0.035)
    move[0] += 0.008 * wing
    move[1] += 0.004 * wing
    const fold = plan.folds[0]
    distanceToPath(side, y, fold.path, nearest)
    const reach = nearest.distance / (fold.width * 1.7)
    const fade = Math.sin(Math.min(1, nearest.along * 0.8 + 0.16) * Math.PI)
    move[2] -= 0.0055 * fade * Math.exp(-reach * reach)
    move[1] -= 0.006 * patch(side, y, 0.23, browHeight(0.23), 0.06, 0.03)
    move[1] += 0.008 * patch(side, y, 0, 0.05, 0.12, 0.05)
    move[2] *= smooth(-0.05, 0.12, z)
  }

  function sorrow({ side, y }: SkinSpot, move: Point) {
    const inner = onBrow(side, y, 0, 0.12)
    const outer = onBrow(side, y, 0.17, 0.27)
    move[0] = -0.01 * inner * smooth(0.015, 0.06, side)
    move[1] = 0.044 * inner - 0.012 * outer
    move[2] = 0.006 * inner
    move[1] -= 0.008 * patch(side, y, eye.x + 0.07, eye.y + 0.055, 0.05, 0.025) * aroundEye(side, y)
    const corner = patch(side, y, mouth.halfWidth, mouth.y - 0.004, 0.048, 0.045)
    move[1] -= 0.007 * corner
    move[0] -= 0.004 * corner
    move[2] -= 0.004 * corner
    const middle = patch(side, y, 0, mouth.y - 0.01, 0.065, 0.03)
    move[1] += 0.004 * middle
    move[2] += 0.003 * middle
    const ball = patch(side, y, 0, 0.07, 0.08, 0.05)
    move[1] += 0.007 * ball
    move[2] += 0.005 * ball
  }

  function jaw({ side, y, z, lipStep, lipAcross, isLowerLip }: SkinSpot, move: Point, swing: number) {
    const reach = Math.abs(lipAcross)
    const general = smooth(0.3, 0.1, y) * smooth(0.34, 0.16, side) * mix(smooth(-0.14, -0.01, y), 1, smooth(0.1, 0.2, z))
    const nearSlit = reach < 1 ? Math.sqrt(1 - reach * reach) * (1 - smooth(0.02, 0.085, lipStep)) : 0
    const weight = mix(general, isLowerLip ? 1 : 0, nearSlit)
    move[1] -= swing * weight * (z - JAW_HINGE.z)
    move[2] += swing * weight * (y - JAW_HINGE.y)
    if (!isLowerLip) move[1] += swing * 0.055 * nearSlit
    move[0] -= swing * 0.07 * patch(side, y, mouth.halfWidth, mouth.y, 0.05)
  }

  function wonder(spot: SkinSpot, move: Point) {
    const { side, y } = spot
    const lifted = onBrow(side, y, 0, 0.3)
    move[1] = 0.042 * lifted
    move[2] = 0.003 * lifted
    jaw(spot, move, 0.075)
  }

  function browLift({ side, y }: SkinSpot, move: Point) {
    const lifted = onBrow(side, y, 0, 0.3)
    move[0] = 0
    move[1] = 0.034 * lifted * mix(0.4, 1, smooth(0.05, 0.15, side))
    move[2] = 0.004 * lifted
  }

  const shapes: Record<ExpressionName, (spot: SkinSpot, move: Point) => void> = {
    smile,
    sorrow,
    wonder,
    browLift,
    mouthOpen: (spot, move) => jaw(spot, move, JAW_SWING),
  }

  return function moveFor(name: ExpressionName, spot: SkinSpot, move: Point) {
    move[0] = move[1] = move[2] = 0
    if (spot.z < -0.12) return move
    shapes[name](spot, move)
    return move
  }
}

export type MoveFor = ReturnType<typeof createExpressions>
