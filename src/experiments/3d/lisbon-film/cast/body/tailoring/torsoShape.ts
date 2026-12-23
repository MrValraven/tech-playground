import type { Vector3 } from 'three'
import type { Physique } from '../../../../alfama-tram/people/physique'
import { bump, curveThrough } from './curves'
import type { Knot } from './curves'

export interface TorsoKnots {
  side: readonly Knot[]
  front: readonly Knot[]
  back: readonly Knot[]
  depth?: readonly Knot[]
  bust?: { height: number; spread: number; size: number; fullness: number }
}

export type TorsoShape = (angle: number, height: number, padding: number, target: Vector3) => Vector3

const FULLNESS = 2.35

export function createTorsoShape({ scale, girth }: Physique, knots: TorsoKnots): TorsoShape {
  const side = curveThrough(knots.side, scale, girth)
  const front = curveThrough(knots.front, scale, girth)
  const back = curveThrough(knots.back, scale, girth)
  const depth = curveThrough(knots.depth ?? [[0, 0], [2, 0]], scale, scale)
  const { bust } = knots
  return (angle, height, padding, target) => {
    const sine = Math.sin(angle)
    const cosine = Math.cos(angle)
    const reach = (Math.abs(sine) ** FULLNESS + Math.abs(cosine) ** FULLNESS) ** (-1 / FULLNESS)
    const swell = bust && cosine > 0 ? bust.fullness * girth * bump(Math.abs(sine), bust.spread, 0.36) * bump(height, bust.height * scale, bust.size * scale) * cosine : 0
    const x = sine * reach * (side(height) + padding)
    const z = cosine * reach * ((cosine > 0 ? front(height) : back(height)) + padding) + swell + depth(height)
    return target.set(x, height, z)
  }
}
