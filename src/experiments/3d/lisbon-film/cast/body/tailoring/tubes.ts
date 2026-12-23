import type { Physique } from '../../../../alfama-tram/people/physique'
import { sideSign } from '../skeleton'
import type { Side } from '../skeleton'
import { curveThrough } from './curves'
import type { Curve, Knot } from './curves'
import { smooth } from '../turning'
import type { Surface } from './garmentMesh'

export interface TubeKnots {
  side: readonly Knot[]
  front: readonly Knot[]
  back?: readonly Knot[]
  inward?: readonly Knot[]
  forward?: readonly Knot[]
}

export interface TubeShape {
  side: Curve
  front: Curve
  back: Curve
  inward: Curve
  forward: Curve
  fromHeight: number
  toHeight: number
}

export function createTubeShape(scale: number, knots: TubeKnots): TubeShape {
  const flat: readonly Knot[] = [
    [0, 0],
    [2, 0],
  ]
  return {
    side: curveThrough(knots.side, scale, scale),
    front: curveThrough(knots.front, scale, scale),
    back: curveThrough(knots.back ?? knots.front, scale, scale),
    inward: curveThrough(knots.inward ?? flat, scale, scale),
    forward: curveThrough(knots.forward ?? flat, scale, scale),
    fromHeight: knots.side[0][0] * scale,
    toHeight: knots.side[knots.side.length - 1][0] * scale,
  }
}

const TIGHTEST = 0.35

export function tubeSurface(shape: TubeShape, centre: number, side: Side, reshape?: (angle: number, height: number) => number): Surface {
  const sign = sideSign(side)
  return (across, along, target) => {
    const angle = across * Math.PI * 2 - (sign * Math.PI) / 2
    const height = shape.fromHeight + (shape.toHeight - shape.fromHeight) * along
    const cosine = Math.cos(angle)
    const extra = reshape ? reshape(angle * sign, height) : 0
    const aside = shape.side(height)
    const ahead = cosine > 0 ? shape.front(height) : shape.back(height)
    const x = centre * sign - sign * shape.inward(height) + Math.sin(angle) * Math.max(aside * TIGHTEST, aside + extra)
    const z = cosine * Math.max(ahead * TIGHTEST, ahead + extra) + shape.forward(height)
    return target.set(x, height, z)
  }
}

export function sleeveKnots({ shoulder, upperArm, forearm, scale }: Physique, radii: { wrist: number; forearm: number; elbow: number; upper: number; shoulder: number }): TubeKnots {
  const joint = shoulder / scale
  const elbow = joint - upperArm / scale
  const wrist = elbow - forearm / scale
  const rounded = (share: number): Knot[] => [
    [wrist + 0.004, radii.wrist * share],
    [wrist + 0.03, radii.wrist * 1.12 * share],
    [wrist + 0.09, (radii.wrist * 0.4 + radii.forearm * 0.6) * share],
    [elbow - 0.06, radii.forearm * share],
    [elbow, radii.elbow * share],
    [elbow + 0.06, radii.elbow * 1.01 * share],
    [joint - 0.12, radii.upper * share],
    [joint - 0.05, radii.shoulder * share],
    [joint - 0.01, radii.shoulder * share],
    [joint + 0.012, radii.shoulder * 0.94 * share],
    [joint + 0.022, radii.shoulder * 0.85 * share],
    [joint + 0.031, radii.shoulder * 0.67 * share],
    [joint + 0.037, radii.shoulder * 0.42 * share],
    [joint + 0.04, radii.shoulder * 0.02 * share],
  ]
  return {
    side: rounded(1),
    front: rounded(1.08),
    inward: [
      [wrist, 0],
      [joint - 0.06, 0],
      [joint, 0.006],
      [joint + 0.03, 0.013],
      [joint + 0.04, 0.015],
    ],
  }
}

export const wristTuck = ({ shoulder, upperArm, forearm, scale }: Physique) => {
  const wrist = shoulder - upperArm - forearm
  return (angle: number, height: number) => -0.0075 * scale * Math.sin(angle) ** 2 * (1 - smooth(height, wrist, wrist + 0.06 * scale))
}

export const armholeTuck = ({ shoulder, scale }: Physique, radius: number) => (angle: number, height: number) =>
  -radius * scale * 0.62 * smooth(-Math.sin(angle), 0.05, 0.85) * smooth(height, shoulder - 0.085 * scale, shoulder - 0.01 * scale)
