import { limbDistance, softUnion } from '../body/tailoring/surfaceNets'
import type { Bounds, Field, Point } from '../body/tailoring/surfaceNets'
import { FINGER, FINGER_COUNT, fingerPlans, knuckleSpots } from './handPlan'

export const HAND_BOUNDS: Bounds = [
  [-0.055, -0.186, -0.056],
  [0.026, 0.05, 0.104],
]

interface Limb {
  from: Point
  to: Point
  fromRadius: number
  toRadius: number
  softness: number
}

const limb = (from: Point, to: Point, fromRadius: number, toRadius: number, softness: number): Limb => ({ from, to, fromRadius, toRadius, softness })
const between = (from: Point, to: Point, share: number, shift: Point = [0, 0, 0]): Point => [0, 1, 2].map(axis => from[axis] + (to[axis] - from[axis]) * share + shift[axis]) as unknown as Point

const carpals = [0, 0.0135, 0.0045, -0.005, -0.0135]
const longFingers = [FINGER.index, FINGER.middle, FINGER.ring, FINGER.little]

const palmLimbs: Limb[] = [
  limb([0.0005, 0.07, 0.0115], [0.0005, -0.006, 0.0112], 0.0152, 0.0128, 0.016),
  limb([0.0005, 0.07, -0.0115], [0.0005, -0.006, -0.0112], 0.0152, 0.0128, 0.016),
  ...longFingers.map(finger => limb([-0.001, -0.012, carpals[finger]], between(knuckleSpots[finger][0], knuckleSpots[finger][0], 0, [-0.0025, 0, 0]), 0.0128, 0.0108, 0.014)),
  limb([-0.0115, -0.027, 0.017], [-0.0125, -0.057, 0.0275], 0.0135, 0.0112, 0.014),
  limb([-0.0095, -0.028, -0.0175], [-0.0095, -0.062, -0.0255], 0.0118, 0.0098, 0.013),
  limb([-0.0085, -0.0765, 0.0235], [-0.0085, -0.0665, -0.0255], 0.0072, 0.0068, 0.009),
  limb(between(knuckleSpots[0][0], knuckleSpots[0][1], 0.75), [-0.004, -0.062, 0.025], 0.0068, 0.0066, 0.017),
]

const knuckleHeads = longFingers.map(finger => ({ centre: between(knuckleSpots[finger][0], knuckleSpots[finger][0], 0, [0.0028, 0.001, 0]), radius: 0.0086 - Math.abs(finger - 2) * 0.0004 }))
const tendons = longFingers.map(finger => limb([0.0125, -0.028, carpals[finger] * 0.8], between(knuckleSpots[finger][0], knuckleSpots[finger][0], 0, [0.0088, 0.004, 0]), 0.0006, 0.0017, 0.0055))
const veins: Limb[] = [
  limb([0.0142, 0.005, 0.004], [0.0132, -0.032, 0.009], 0.0009, 0.001, 0.0032),
  limb([0.0132, -0.032, 0.009], [0.0118, -0.064, 0.0165], 0.001, 0.0008, 0.0032),
  limb([0.0132, -0.032, 0.009], [0.0122, -0.058, -0.0025], 0.0009, 0.0008, 0.0032),
  limb([0.0138, -0.008, -0.01], [0.0118, -0.058, -0.0205], 0.0009, 0.0007, 0.0032),
]

const distanceTo = (x: number, y: number, z: number, { from, to, fromRadius, toRadius }: Limb) => limbDistance(x, y, z, from, to, fromRadius, toRadius)

const fingerLimbs = fingerPlans.map(({ radii, lengths, direction }, finger) => {
  const spots = knuckleSpots[finger]
  const pad = finger === FINGER.thumb ? [-0.0009, 0, -0.0011] : [-0.0014, 0, 0]
  const limbs: Limb[] = []
  for (let bone = 0; bone < 3; bone++) {
    const isTip = bone === 2
    const end = isTip ? between(spots[2], spots[3], 1 - radii[3] / lengths[2]) : spots[bone + 1]
    limbs.push(limb(spots[bone], end, radii[bone], radii[bone + 1], 0.0024))
    limbs.push(limb(between(spots[bone], end, isTip ? 0.45 : 0.3, pad as unknown as Point), between(spots[bone], end, isTip ? 0.92 : 0.7, pad as unknown as Point), radii[bone] * 0.9, radii[bone + 1] * (isTip ? 0.95 : 0.9), 0.0035))
  }
  return { limbs, joints: [1, 2].map(joint => ({ spot: spots[joint], radius: radii[joint] * 1.035 })), direction }
})

export function fingerDistance(finger: number, x: number, y: number, z: number, boniness: number) {
  const { limbs, joints } = fingerLimbs[finger]
  let distance = distanceTo(x, y, z, limbs[0])
  for (let index = 1; index < limbs.length; index++) distance = softUnion(distance, distanceTo(x, y, z, limbs[index]), limbs[index].softness)
  for (const { spot, radius } of joints) distance = softUnion(distance, Math.hypot(x - spot[0], y - spot[1], z - spot[2]) - radius * (1 + boniness * 0.035), 0.0028)
  return distance
}

export function palmDistance(x: number, y: number, z: number, boniness: number) {
  let distance = distanceTo(x, y, z, palmLimbs[0])
  for (let index = 1; index < palmLimbs.length; index++) distance = softUnion(distance, distanceTo(x, y, z, palmLimbs[index]), palmLimbs[index].softness)
  for (const { centre, radius } of knuckleHeads) distance = softUnion(distance, Math.hypot(x - centre[0], y - centre[1], z - centre[2]) - radius, 0.007)
  if (x > 0.002) {
    for (const tendon of tendons) distance = softUnion(distance, distanceTo(x, y, z, tendon) - boniness * 0.0003, tendon.softness)
    if (boniness > 0.5) for (const vein of veins) distance = softUnion(distance, distanceTo(x, y, z, vein), vein.softness)
  }
  return distance
}

const PALM_END = -0.099
const FAR = 0.025
const fingerSleeves = fingerPlans.map(({ radii }, finger) => ({ from: knuckleSpots[finger][0], to: knuckleSpots[finger][3], radius: radii[0] + 0.0025 }))

export function createHandField(boniness: number): Field {
  return (x, y, z) => {
    const palm = y < PALM_END - FAR ? PALM_END - y : palmDistance(x, y, z, boniness)
    let hand = palm
    let fingers = 1
    for (let finger = 0; finger < FINGER_COUNT; finger++) {
      const { from, to, radius } = fingerSleeves[finger]
      const nearest = limbDistance(x, y, z, from, to, radius, radius)
      if (finger !== FINGER.thumb && (nearest > FAR || nearest > palm + 0.0225)) {
        fingers = Math.min(fingers, nearest)
        hand = Math.min(hand, nearest)
        continue
      }
      const distance = fingerDistance(finger, x, y, z, boniness)
      fingers = finger === FINGER.thumb ? distance : softUnion(fingers, distance, 0.0016)
      hand = softUnion(hand, softUnion(palm, distance, finger === FINGER.thumb ? 0.016 : 0.0085), 0.0012)
    }
    return softUnion(hand, fingers, 0.0008)
  }
}
