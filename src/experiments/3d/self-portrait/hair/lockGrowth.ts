import type { RestField, Slope } from '../../../../components/portrait/hair/restField'
import { clamp, mix, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { combAt, lengthAt, thicknessAt } from './combing'

export const LOCK_POINTS = 25
const CLEARANCE = 0.012

export interface Lock {
  root: Point
  points: Float32Array
  across: Float32Array
  outward: Float32Array
  length: number
  layer: number
  phase: number
  width: number
  airiness: number
}

const slope: Slope = { x: 0, y: 0, z: 0 }
const comb: Slope = { x: 0, y: 0, z: 0 }

export function growLock(root: Point, depth: number, field: RestField, random: () => number): Lock {
  const [rootX, rootY, rootZ] = root
  const layer = mix(0.3, 1.04, Math.pow(random(), 0.4))
  const phase = random()
  const isAtFront = smoothstep(0.1, 0.42, rootZ) * smoothstep(0.6, 0.8, rootY)
  const forward = random() < 0.62 ? isAtFront * smoothstep(0.32, 0.22, depth) * smoothstep(-0.02, -0.12, rootX) * smoothstep(-0.42, -0.34, rootX) : 0
  const length = lengthAt(rootX, rootY, rootZ, depth) * mix(0.84, 1.12, random()) * (1 - 0.28 * forward)
  const isBehind = Math.max(smoothstep(0, -0.45, rootZ), smoothstep(0.3, 0.6, Math.abs(rootX)))
  const step = length / (LOCK_POINTS - 1)
  const isLoose = random() < 0.35
  const flick = (isLoose ? 0.7 : 0.12) * smoothstep(-0.1, 0.4, rootZ) + (isLoose ? 0.2 : 0) * smoothstep(0.85, 1.05, rootY) * (1 - isBehind)
  const isRootedBeside = smoothstep(0.35, 0.6, Math.abs(rootX)) * smoothstep(-0.75, -0.45, rootZ)
  const tucked = isLoose ? mix(0.4, 1, isBehind) : 1
  const swerve = (random() - 0.5) * mix(0.7, 0.26, isBehind)
  const waveLength = mix(0.55, 0.85, random())
  const waveStrength = mix(0.35, 0.75, random()) * smoothstep(0.2, 0.6, length) * mix(1, 0.32, isBehind)

  const points = new Float32Array(LOCK_POINTS * 3)
  const across = new Float32Array(LOCK_POINTS * 3)
  const outward = new Float32Array(LOCK_POINTS * 3)
  let [x, y, z] = root
  field.slopeAt(x, y, z, slope)
  combAt(x, y, z, comb)
  const uprightness = 1 - 0.5 * isBehind
  let headingX = slope.x * uprightness + comb.x * (1 - uprightness)
  let headingY = slope.y * uprightness + comb.y * (1 - uprightness) + 0.35 * isAtFront
  let headingZ = slope.z * uprightness + comb.z * (1 - uprightness) + 0.3 * isAtFront

  for (let index = 0; index < LOCK_POINTS; index++) {
    const travelled = index * step
    const share = index / (LOCK_POINTS - 1)
    let distance = field.slopeAt(x, y, z, slope)
    if (index > 0 && distance < CLEARANCE) {
      const push = CLEARANCE - distance
      x += slope.x * push
      y += slope.y * push
      z += slope.z * push
      distance = CLEARANCE
    }
    points.set([x, y, z], index * 3)

    combAt(x, y, z, comb)
    if (forward > 0) {
      comb.x = mix(comb.x, -0.5, forward)
      comb.y = mix(comb.y, mix(0.55, -0.12, share), forward)
      comb.z = mix(comb.z, mix(0.7, -0.1, share), forward)
    }
    const into = comb.x * slope.x + comb.y * slope.y + comb.z * slope.z
    let alongX = comb.x - slope.x * into
    let alongY = comb.y - slope.y * into
    let alongZ = comb.z - slope.z * into
    const alongLength = Math.hypot(alongX, alongY, alongZ) || 1
    alongX /= alongLength
    alongY /= alongLength
    alongZ /= alongLength
    const sideX = alongY * slope.z - alongZ * slope.y
    const sideY = alongZ * slope.x - alongX * slope.z
    const sideZ = alongX * slope.y - alongY * slope.x
    const sway = swerve + Math.sin((travelled / waveLength + phase) * Math.PI * 2) * waveStrength
    const isBeside = Math.max(isRootedBeside, smoothstep(0.5, 0.72, Math.abs(x)) * smoothstep(1.08, 0.9, y))
    const wanted = (thicknessAt(x, y, z) + 0.1 * forward) * layer * (1 - mix(mix(0.2, 0.3, isBehind), 0.8, isBeside) * tucked * smoothstep(mix(0.55, 0.3, isBeside), 1, share)) * smoothstep(-0.02, mix(0.2, 0.32, isAtFront), travelled)
    const tipping = flick * smoothstep(0.62, 1, share)
    const climb = clamp((wanted - distance) * 6, -0.8, 1.7) + tipping
    const goalX = alongX + sideX * sway + slope.x * climb
    const goalY = alongY + sideY * sway + slope.y * climb
    const goalZ = alongZ + sideZ * sway + slope.z * climb
    const goalLength = Math.hypot(goalX, goalY, goalZ) || 1
    const turn = mix(0.12, mix(0.34, 0.45, isBehind), smoothstep(0, 0.2, travelled))
    headingX = mix(headingX, goalX / goalLength, turn)
    headingY = mix(headingY, goalY / goalLength, turn)
    headingZ = mix(headingZ, goalZ / goalLength, turn)
    const headingLength = Math.hypot(headingX, headingY, headingZ) || 1
    headingX /= headingLength
    headingY /= headingLength
    headingZ /= headingLength

    const crossX = headingY * slope.z - headingZ * slope.y
    const crossY = headingZ * slope.x - headingX * slope.z
    const crossZ = headingX * slope.y - headingY * slope.x
    const crossLength = Math.hypot(crossX, crossY, crossZ)
    const isUpright = crossLength < 0.2
    const flatX = isUpright ? sideX : crossX / crossLength
    const flatY = isUpright ? sideY : crossY / crossLength
    const flatZ = isUpright ? sideZ : crossZ / crossLength
    across.set([flatX, flatY, flatZ], index * 3)
    outward.set([flatY * headingZ - flatZ * headingY, flatZ * headingX - flatX * headingZ, flatX * headingY - flatY * headingX], index * 3)
    x += headingX * step
    y += headingY * step
    z += headingZ * step
  }
  return { root, points, across, outward, length, layer, phase, width: mix(0.03, 0.055, random()) * mix(0.35, 1, smoothstep(0.08, 0.4, length)), airiness: forward }
}
