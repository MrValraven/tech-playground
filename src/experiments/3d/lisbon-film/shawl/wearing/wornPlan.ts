import { CatmullRomCurve3, Vector3 } from 'three'
import { eased } from '../../screenplay/easing'
import { CELL, SIDE, weaveCloth } from '../cloth/weave'

const DIAGONAL_CELL = CELL * Math.SQRT2
const MIDDLE = (SIDE - 1) / 2
export const HELD_AT = 9

export const wornWeave = weaveCloth((column, row) => row >= column)
export const foldSlots = Array.from({ length: SIDE }, (_, index) => wornWeave.slots[index * SIDE + index])
export const reachAlong = (foldIndex: number) => (foldIndex - MIDDLE) * DIAGONAL_CELL

const collar: readonly (readonly [number, number, number])[] = [
  [0, 0.19, -0.122],
  [0.06, 0.192, -0.104],
  [0.1, 0.19, -0.058],
  [0.112, 0.18, -0.002],
  [0.1, 0.152, 0.048],
  [0.08, 0.112, 0.097],
  [0.048, 0.066, 0.141],
  [0.004, 0.008, 0.17],
  [-0.045, -0.052, 0.184],
  [-0.072, -0.12, 0.187],
  [-0.086, -0.19, 0.183],
  [-0.098, -0.26, 0.18],
  [-0.106, -0.32, 0.178],
  [-0.112, -0.38, 0.176],
  [-0.118, -0.44, 0.176],
  [-0.122, -0.5, 0.176],
  [-0.126, -0.56, 0.176],
]
const collarCurve = new CatmullRomCurve3(collar.map(spot => new Vector3(...spot)))
const collarSpots = collar.map((_, index) => collarCurve.getPoint(index / (collar.length - 1)))

export function wornCollar(foldIndex: number, scale: number, target: Vector3) {
  const steps = Math.abs(foldIndex - MIDDLE)
  const sign = foldIndex < MIDDLE ? 1 : -1
  target.copy(collarSpots[steps]).multiplyScalar(scale)
  target.x *= sign
  if (steps > 4) target.z += sign * 0.008
  return target
}

export function heldCollar(foldIndex: number, scale: number, target: Vector3) {
  const steps = Math.abs(foldIndex - MIDDLE)
  const sign = foldIndex < MIDDLE ? 1 : -1
  const beyond = Math.max(0, steps - HELD_AT)
  const across = Math.min(steps, HELD_AT) * 0.0565
  const sag = (1 - (Math.min(steps, HELD_AT) / HELD_AT) ** 2) * 0.05
  return target.set(sign * (across + beyond * 0.008), 0.15 - sag - beyond * 0.058, -0.3 - (1 - Math.min(steps, HELD_AT) / HELD_AT) * 0.02).multiplyScalar(scale)
}

const worn = new Vector3()
const held = new Vector3()

export function drapedCollar(foldIndex: number, scale: number, share: number, target: Vector3) {
  wornCollar(foldIndex, scale, worn)
  if (share >= 1) return target.copy(worn)
  heldCollar(foldIndex, scale, held)
  const steps = Math.abs(foldIndex - MIDDLE)
  const sign = foldIndex < MIDDLE ? 1 : -1
  const arrival = eased(share, steps * 0.012, 0.62 + steps * 0.034)
  const swing = Math.sin(arrival * Math.PI) * Math.min(1, steps / 7)
  target.lerpVectors(held, worn, arrival)
  target.x += sign * swing * 0.17 * scale
  target.y += swing * 0.09 * scale
  return target
}

const NECK_HOLD = 6
const CROSSING = 7

export function holdOn(foldIndex: number, share: number) {
  const steps = Math.abs(foldIndex - MIDDLE)
  const whenWorn = steps <= NECK_HOLD ? 0.7 : steps <= CROSSING + 1 ? 0.75 : 0
  if (share >= 1) return whenWorn
  const whenHeld = steps === HELD_AT || steps === HELD_AT - 1 ? 0.35 : eased(share, 0.1, 0.5) * (steps < HELD_AT ? 0.25 : 0)
  return whenHeld + (whenWorn - whenHeld) * eased(share, 0.72, 1)
}

const down = new Vector3(0, -1, 0)
const outward = new Vector3()

export function spreadFromCollar(slot: number, scale: number, target: Vector3) {
  const column = wornWeave.columns[slot]
  const row = wornWeave.rows[slot]
  const along = (column + row) / 2
  const depth = ((row - column) * CELL) / Math.SQRT2
  const low = Math.floor(along)
  wornCollar(low, scale, target)
  if (along > low) target.add(wornCollar(low + 1, scale, worn)).multiplyScalar(0.5)
  const steps = Math.abs(along - MIDDLE)
  const sign = along < MIDDLE ? 1 : -1
  const turn = Math.min(1, steps / 2.4) * 1.45 + Math.min(1, Math.max(0, steps - 2.4) / 3) * 0.75
  outward.set(Math.sin(turn) * sign, 0, -Math.cos(turn))
  const isBeyondCrossing = steps > CROSSING
  const reach = isBeyondCrossing ? depth * 0.42 : Math.min(depth, (0.06 + 0.11 * Math.sin(Math.min(turn, 1.6))) * scale)
  const drop = isBeyondCrossing ? depth * 0.9 : Math.max(0, depth - reach * 0.7)
  if (isBeyondCrossing) outward.set(sign, 0, 0.12)
  return target.addScaledVector(outward, reach).addScaledVector(down, drop)
}
