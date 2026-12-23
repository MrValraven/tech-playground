import type { RestField, Slope } from '../../../../components/portrait/hair/restField'
import { bump, clamp, mix, smoothPath, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { FRAMING_TRESSES, isFallingForward, railAt, tressAt } from './rails'
import type { Fall, Place } from './rails'
import { fallOrder, hairlineDepth, partingAt, partingStrength, rootLayer } from './scalp'

export const LOCK_POINTS = 48

const STEP = 0.058
const MOST_STEPS = 118
const VIA_HEIGHT = 0.86

export interface Lock {
  root: readonly [number, number, number]
  fall: Fall
  isForward: boolean
  phase: number
  points: Float32Array
  outwards: Float32Array
  length: number
}

const slope: Slope = { x: 0, y: 0, z: 0 }
const place: Place = { x: 0, z: 0 }
const earRoom: EarRoom = { height: 0, depth: 0 }

function restingLift(x: number, y: number, z: number, fall: Fall, travelled: number) {
  const besideParting = Math.abs(x - partingAt(z))
  const nearCrown = smoothstep(0.55, 0.85, y)
  const doming = mix(1, mix(0.36, 1, smoothstep(0, fall.isTucked ? 0.56 : 0.85, besideParting)), nearCrown * smoothstep(-0.75, -0.25, z))
  const crownFullness = (1.12 - 0.4 * smoothstep(-0.9, -1.8, y)) * doming * (1 - 0.45 * smoothstep(0.2, 0.6, z) * smoothstep(0.4, 0.7, y))
  const flatness = fall.isTucked
    ? 1 - 0.8 * smoothstep(0.4, 0.6, x) * smoothstep(-0.68, -0.32, z) * smoothstep(-0.8, -0.2, y) * smoothstep(0.8, 0.42, y) - 0.24 * bump(y, 0.72, 0.22) * smoothstep(0.4, 0.6, x)
    : 1 - 0.8 * smoothstep(0.24, 0.04, fall.order) * smoothstep(0.0, 0.3, z) * smoothstep(-1.4, -1.0, y) * smoothstep(0.6, 0.2, y)
  const rise = smoothstep(0, 0.34, travelled)
  return (0.02 + 0.155 * Math.pow(fall.layer, 0.85) * crownFullness * flatness) * mix(0.12, 1, rise)
}

export interface EarRoom {
  height: number
  depth: number
}

export function clearTuckedEar(x: number, height: number, depth: number, margin: number, room: EarRoom) {
  const upward = (height + 0.17) / (0.345 + margin)
  const forward = (depth + 0.15) / ((depth > -0.15 ? 0.17 : 0.15) + margin)
  const reach = Math.sqrt(upward * upward + forward * forward)
  room.height = height
  room.depth = depth
  if (reach >= 1 || x < 0.5) return
  const grown = mix(1, 1 / Math.max(reach, 0.2), smoothstep(0.5, 0.62, x))
  room.height += (height + 0.17) * (grown - 1)
  room.depth += (depth + 0.15) * (grown - 1)
}

export function growLock(root: readonly [number, number, number], field: RestField, random: () => number): Lock {
  const [rootX, rootY, rootZ] = root
  const isTucked = rootX > partingAt(rootZ)
  const order = clamp(fallOrder(rootX, rootY, rootZ) + (random() - 0.5) * 0.05, 0, 1)
  const fall: Fall = {
    isTucked,
    order,
    tress: tressAt(isTucked, order),
    layer: clamp(rootLayer(rootX, rootY, rootZ) + (random() - 0.5) * 0.24, 0, 1),
  }
  const isForward = isFallingForward(fall)
  const mirror = isTucked ? 1 : -1
  const faceFraming = isForward ? smoothstep(0.2, 0, order) : 0
  const endHeight = -4.2 + (random() - 0.5) * 0.6 + 0.25 * (isForward ? 0 : smoothstep(0.95, 0.5, order)) + faceFraming * (isTucked ? 0.5 : 0.75) * random() + (1 - fall.layer) * 0.25
  const splitting = partingStrength(rootZ)
  const viaX = mirror * (isTucked ? 0.56 : 0.5) * mix(0.25, 1, splitting)
  const viaZ = isTucked ? mix(0.38, -0.72, order) : mix(0.42, -0.62, order)
  const earMargin = 0.015 + 0.13 * random()
  const viaHeight = VIA_HEIGHT - 0.12 * faceFraming

  const point = new Float64Array(root)
  field.slopeAt(rootX, rootY, rootZ, slope)
  const nearParting = smoothstep(0.45, 0, Math.abs(rootX - partingAt(rootZ))) * smoothstep(0.55, 0.8, rootY)
  let headingX = slope.x * (0.5 + 0.35 * nearParting) + mirror * 0.7 * nearParting * splitting
  let headingY = slope.y * (0.5 + 0.35 * nearParting)
  let headingZ = slope.z * (0.5 + 0.35 * nearParting) - 0.25 * smoothstep(0.5, 0.2, order) - 0.9 * (1 - splitting) * smoothstep(0.7, 1, rootY)
  const trail: number[] = [...point]
  const lifts: number[] = [slope.x, slope.y, slope.z]
  let travelled = 0

  for (let step = 0; step < MOST_STEPS && point[1] > endHeight; step++) {
    const besideParting = Math.abs(point[0] - partingAt(point[2]))
    const towardRail = Math.max(
      smoothstep(0.16, 0.56, besideParting),
      smoothstep(0.55, 0.85, order),
      smoothstep(0.55, 0.3, point[1]),
    )
    const lookAhead = mix(0.36, 0.5, smoothstep(-0.4, -1.6, point[1]))
    const aimHeight = Math.min(point[1] - lookAhead, 0.42)
    railAt(fall, aimHeight, place)
    const isAboveEar = isTucked && point[2] > -0.33 && point[1] > 0.05
    const landing = isAboveEar ? Math.max(aimHeight, 0.25 + 0.2 * fall.layer) : aimHeight
    const aimX = mix(viaX, place.x, towardRail) - point[0]
    const aimY = mix(viaHeight, landing, towardRail) - point[1]
    const aimZ = mix(viaZ, place.z, towardRail) - point[2]
    const aimLength = Math.hypot(aimX, aimY, aimZ) || 1
    const turn = 0.26
    headingX += (aimX / aimLength) * turn
    headingY += (aimY / aimLength) * turn
    headingZ += (aimZ / aimLength) * turn
    const headingLength = Math.hypot(headingX, headingY, headingZ) || 1
    const fromX = point[0]
    const fromY = point[1]
    const fromZ = point[2]
    point[0] += (headingX / headingLength) * STEP
    point[1] += (headingY / headingLength) * STEP
    point[2] += (headingZ / headingLength) * STEP
    travelled += STEP

    const lift = restingLift(point[0], point[1], point[2], fall, travelled)
    const distance = field.slopeAt(point[0], point[1], point[2], slope)
    if (distance < lift) {
      const push = (lift - distance) * (distance < 0.01 ? 1 : 0.6)
      point[0] += slope.x * push
      point[1] += slope.y * push
      point[2] += slope.z * push
    } else if (point[1] > -0.1) {
      const pull = Math.min(distance - lift, 0.05) * 0.3 * smoothstep(-0.1, 0.4, point[1])
      point[0] -= slope.x * pull
      point[1] -= slope.y * pull
      point[2] -= slope.z * pull
    }
    if (rootZ > 0.3 && point[2] > 0.25 && point[1] > 0.3 && Math.abs(point[0]) < 0.62) {
      const lack = 0.05 - hairlineDepth(point[0], point[1], point[2])
      if (lack > 0) point[1] += Math.min(lack, 0.04)
    }
    if (isTucked) {
      clearTuckedEar(point[0], point[1], point[2], earMargin, earRoom)
      point[1] = earRoom.height
      point[2] = earRoom.depth
    }
    headingX = point[0] - fromX
    headingY = point[1] - fromY
    headingZ = point[2] - fromZ
    const moved = Math.hypot(headingX, headingY, headingZ) || 1
    headingX /= moved
    headingY /= moved
    headingZ /= moved
    trail.push(point[0], point[1], point[2])
    lifts.push(slope.x, slope.y, slope.z)
  }

  const phase = random()
  const points = shapeTrail(trail, lifts, fall, phase, field)
  return { root, fall, isForward, phase, ...points }
}

function relaxTrail(trail: Float32Array, rounds: number) {
  for (let round = 0; round < rounds; round++) {
    let beforeX = trail[0]
    let beforeY = trail[1]
    let beforeZ = trail[2]
    for (let offset = 3; offset < trail.length - 3; offset += 3) {
      const smoothX = (beforeX + trail[offset] * 2 + trail[offset + 3]) / 4
      const smoothY = (beforeY + trail[offset + 1] * 2 + trail[offset + 4]) / 4
      const smoothZ = (beforeZ + trail[offset + 2] * 2 + trail[offset + 5]) / 4
      beforeX = trail[offset]
      beforeY = trail[offset + 1]
      beforeZ = trail[offset + 2]
      trail[offset] = smoothX
      trail[offset + 1] = smoothY
      trail[offset + 2] = smoothZ
    }
  }
}

function shapeTrail(trail: number[], lifts: number[], fall: Fall, phase: number, field: RestField) {
  const count = trail.length / 3
  const waved = new Float32Array(trail)
  const atNape = smoothstep(0.7, 0.95, fall.order)
  const waveLength = 1.66 + 0.18 * Math.sin(phase * 40)
  let travelled = 0
  for (let index = 1; index < count - 1; index++) {
    const offset = index * 3
    const alongX = trail[offset + 3] - trail[offset - 3]
    const alongY = trail[offset + 4] - trail[offset - 2]
    const alongZ = trail[offset + 5] - trail[offset - 1]
    const alongLength = Math.hypot(alongX, alongY, alongZ) || 1
    travelled += alongLength / 2
    const outX = lifts[offset]
    const outY = lifts[offset + 1]
    const outZ = lifts[offset + 2]
    const acrossX = (alongY * outZ - alongZ * outY) / alongLength
    const acrossY = (alongZ * outX - alongX * outZ) / alongLength
    const acrossZ = (alongX * outY - alongY * outX) / alongLength
    const height = trail[offset + 1]
    const calmness = fall.isTucked
      ? 0.12 + 0.88 * smoothstep(-0.4, -1.3, height)
      : mix(1, 0.8, smoothstep(0.16, 0, fall.order) * smoothstep(-1.5, -0.9, height))
    const strength = (0.1 + 0.075 * smoothstep(-0.4, -2.2, height)) * smoothstep(0.6, 1.5, travelled) * (0.8 + 0.4 * phase) * calmness
    const turn = (height / waveLength) * Math.PI * 2 + fall.order * 3.1 + phase * mix(1, 0.4, atNape) + (fall.isTucked ? 1.4 * (1 - atNape) : 0) + (FRAMING_TRESSES - fall.tress) * 1.3
    const sideways = Math.sin(turn) * strength
    const lifting = (0.5 + 0.5 * Math.cos(turn + 0.6)) * strength * 0.9
    waved[offset] = trail[offset] + acrossX * sideways + outX * lifting
    waved[offset + 1] = trail[offset + 1] + acrossY * sideways + outY * lifting
    waved[offset + 2] = trail[offset + 2] + acrossZ * sideways + outZ * lifting
  }
  relaxTrail(waved, 6)
  return resample(waved, field)
}

export function drapeWisp(path: readonly Point[], field: RestField): Lock {
  const { path: smoothed } = smoothPath(path, path.map(() => 0), 8)
  const trail = new Float32Array(smoothed.flat())
  for (let offset = 9; offset < trail.length; offset += 3) {
    const distance = field.slopeAt(trail[offset], trail[offset + 1], trail[offset + 2], slope)
    const lack = Math.max(0.035 - distance, 0)
    trail[offset] += slope.x * lack
    trail[offset + 1] += slope.y * lack
    trail[offset + 2] += slope.z * lack
  }
  relaxTrail(trail, 12)
  const [x, y, z] = path[0]
  return {
    root: [x, y, z],
    fall: { isTucked: false, order: 0, layer: 1, tress: FRAMING_TRESSES },
    isForward: true,
    phase: 0.6,
    ...resample(trail, field),
  }
}

function resample(trail: Float32Array, field: RestField) {
  const count = trail.length / 3
  const reached = new Float32Array(count)
  for (let index = 1; index < count; index++) {
    const offset = index * 3
    reached[index] =
      reached[index - 1] +
      Math.hypot(trail[offset] - trail[offset - 3], trail[offset + 1] - trail[offset - 2], trail[offset + 2] - trail[offset - 1])
  }
  const length = reached[count - 1]
  const points = new Float32Array(LOCK_POINTS * 3)
  const outwards = new Float32Array(LOCK_POINTS * 3)
  let span = 0
  for (let index = 0; index < LOCK_POINTS; index++) {
    const wanted = (index / (LOCK_POINTS - 1)) * length
    while (span < count - 2 && reached[span + 1] < wanted) span++
    const share = clamp((wanted - reached[span]) / (reached[span + 1] - reached[span] || 1), 0, 1)
    for (let axis = 0; axis < 3; axis++) {
      points[index * 3 + axis] = mix(trail[span * 3 + axis], trail[span * 3 + 3 + axis], share)
    }
    field.slopeAt(points[index * 3], points[index * 3 + 1], points[index * 3 + 2], slope)
    outwards[index * 3] = slope.x
    outwards[index * 3 + 1] = slope.y
    outwards[index * 3 + 2] = slope.z
  }
  return { points, outwards, length }
}
