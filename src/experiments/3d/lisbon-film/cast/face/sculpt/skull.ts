import type { FacePlan } from '../plans/facePlan'
import { createCurve, mix, smooth } from './forms'
import type { CurveKnot, Point } from './forms'

interface SkullRing {
  level: number
  front: readonly [y: number, z: number]
  side: readonly [y: number, x: number, z: number]
  back: readonly [y: number, z: number]
}

export const NECK_END = -0.4

const RINGS: readonly SkullRing[] = [
  { level: NECK_END, front: [-0.4, 0.11], side: [-0.4, 0.215, -0.03], back: [-0.4, -0.235] },
  { level: -0.25, front: [-0.17, 0.095], side: [-0.17, 0.19, -0.035], back: [-0.17, -0.225] },
  { level: -0.15, front: [-0.06, 0.13], side: [0.01, 0.192, -0.03], back: [-0.02, -0.228] },
  { level: -0.06, front: [-0.024, 0.225], side: [0.12, 0.222, -0.02], back: [0.06, -0.24] },
  { level: 0, front: [0.004, 0.295], side: [0.185, 0.258, -0.01], back: [0.12, -0.255] },
  { level: 0.1, front: [0.1, 0.342], side: [0.235, 0.288, 0], back: [0.18, -0.28] },
  { level: 0.2, front: [0.2, 0.352], side: [0.28, 0.305, 0], back: [0.235, -0.31] },
  { level: 0.3, front: [0.3, 0.354], side: [0.335, 0.315, -0.005], back: [0.29, -0.34] },
  { level: 0.4, front: [0.4, 0.35], side: [0.4, 0.324, -0.01], back: [0.36, -0.372] },
  { level: 0.5, front: [0.5, 0.35], side: [0.48, 0.331, -0.015], back: [0.44, -0.4] },
  { level: 0.6, front: [0.6, 0.362], side: [0.57, 0.335, -0.02], back: [0.53, -0.422] },
  { level: 0.7, front: [0.7, 0.36], side: [0.66, 0.332, -0.03], back: [0.62, -0.434] },
  { level: 0.8, front: [0.805, 0.324], side: [0.76, 0.314, -0.045], back: [0.71, -0.428] },
  { level: 0.88, front: [0.905, 0.245], side: [0.85, 0.27, -0.07], back: [0.79, -0.4] },
  { level: 0.94, front: [0.975, 0.13], side: [0.93, 0.19, -0.105], back: [0.87, -0.34] },
  { level: 0.98, front: [1.002, 0], side: [0.98, 0.092, -0.135], back: [0.945, -0.25] },
  { level: 1, front: [0.985, -0.15], side: [0.985, 0, -0.15], back: [0.985, -0.15] },
]

const readRing = (read: (ring: SkullRing) => number) => createCurve(RINGS.map((ring): CurveKnot => [ring.level, read(ring)]))

export function createSkull({ skull }: FacePlan) {
  const frontHeight = readRing(ring => ring.front[0])
  const frontReach = readRing(ring => ring.front[1])
  const sideHeight = readRing(ring => ring.side[0])
  const sideReach = readRing(ring => ring.side[1])
  const sideDepth = readRing(ring => ring.side[2])
  const backHeight = readRing(ring => ring.back[0])
  const backReach = readRing(ring => ring.back[1])

  function ringAt(level: number) {
    const cheekShare = smooth(0.05, 0.3, level) * smooth(0.62, 0.42, level)
    const jawShare = smooth(-0.17, -0.06, level) * smooth(0.34, 0.14, level)
    const neckShare = smooth(-0.06, -0.2, level)
    const width = mix(mix(mix(skull.width, skull.cheekWidth, cheekShare), skull.jawWidth, jawShare), skull.neckWidth, neckShare)
    const chinShare = smooth(-0.1, 0, level) * smooth(0.14, 0, level)
    return {
      frontY: frontHeight(level) - skull.chinDrop * chinShare,
      frontZ: frontReach(level),
      sideY: sideHeight(level),
      sideX: sideReach(level) * width,
      sideZ: sideDepth(level),
      backY: backHeight(level),
      backZ: backReach(level),
      squareness: mix(2, skull.squareness, smooth(-0.14, 0, level) * smooth(0.95, 0.7, level)),
    }
  }

  function pointOn(ring: ReturnType<typeof ringAt>, angle: number, target: Point) {
    const sine = Math.sin(angle)
    const cosine = Math.cos(angle)
    const reach = Math.pow(Math.pow(Math.abs(sine), ring.squareness) + Math.pow(Math.abs(cosine), ring.squareness), -1 / ring.squareness)
    const sideways = sine * reach
    const forward = cosine * reach
    const weight = Math.min(1, forward * forward)
    const isFront = forward > 0
    target[0] = sideways * ring.sideX
    target[1] = mix(ring.sideY, isFront ? ring.frontY : ring.backY, weight)
    target[2] = ring.sideZ + Math.abs(forward) * ((isFront ? ring.frontZ : ring.backZ) - ring.sideZ)
    return target
  }

  return { ringAt, pointOn, pointAt: (angle: number, level: number, target: Point) => pointOn(ringAt(level), angle, target) }
}

export type Skull = ReturnType<typeof createSkull>
