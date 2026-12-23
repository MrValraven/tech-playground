import { bump, clamp, createCurve, mix, smoothUnion, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { neckAndTorsoField } from '../sculpt/bodyShape'
import { faceField } from '../sculpt/figureField'

export const SCALP_CENTRE: Point = [0, 0.2, -0.03]

const MIDLINE_ROUNDING = 0.022
const AZIMUTH_STEPS = 144
const HEIGHT_STEPS = 72
export const LOWEST_ELEVATION = -1.22
const HIGHEST_ELEVATION = Math.PI / 2

export function headField(x: number, y: number, z: number) {
  const side = Math.sqrt(x * x + MIDLINE_ROUNDING * MIDLINE_ROUNDING)
  const face = faceField(side, y, z)
  return y > 0.3 ? face : smoothUnion(face, neckAndTorsoField(side, y, z), 0.1)
}

const hairlineCurve = createCurve([
  [0, 0.655],
  [0.22, 0.672],
  [0.42, 0.645],
  [0.6, 0.57],
  [0.74, 0.47],
  [0.86, 0.35],
  [0.98, 0.24],
  [1.1, 0.13],
  [1.2, 0.0],
  [1.32, -0.1],
  [1.44, -0.06],
  [1.56, 0.1],
  [1.72, 0.13],
  [1.92, -0.03],
  [2.08, -0.32],
  [2.28, -0.56],
  [2.6, -0.68],
  [3.15, -0.74],
])

export function azimuthAt(x: number, z: number) {
  return Math.atan2(x - SCALP_CENTRE[0], z - SCALP_CENTRE[2])
}

export function hairlineDepth(x: number, y: number, z: number) {
  return y - hairlineCurve(Math.abs(azimuthAt(x, z)))
}

export function partingAt(z: number) {
  const wander = 0.005 * Math.sin(z * 11) + 0.003 * Math.sin(z * 23 + 1.3)
  return mix(0.02, 0.125, smoothstep(-0.75, 0.05, z)) + wander
}

export function partingStrength(z: number) {
  return smoothstep(-0.34, 0.02, z)
}

function besideTuckedEar(x: number, y: number, z: number) {
  return x > partingAt(z) ? smoothstep(-0.58, -0.44, z) * smoothstep(-0.2, -0.28, z) * smoothstep(0.34, 0.2, y) : 0
}

export function fallOrder(x: number, y: number, z: number) {
  const sideways = Math.abs(x - partingAt(z))
  const forward = z + 0.05
  const reach = Math.hypot(sideways, forward)
  const alongParting = clamp(0.5 - (0.5 * forward) / 0.88, 0, 1)
  const around = Math.atan2(sideways, forward) / Math.PI
  const order = mix(alongParting, around, smoothstep(0.12, 0.62, reach))
  return mix(order, clamp(-z - 0.29, 0, 0.2) * 0.6, besideTuckedEar(x, y, z))
}

export function rootLayer(x: number, y: number, z: number) {
  const lowest = hairlineCurve(Math.abs(azimuthAt(x, z)))
  const climbed = clamp((y - lowest) / Math.max(1.14 - lowest, 0.2), 0, 1)
  const nearParting = 1 - clamp(Math.abs(x - partingAt(z)) / 0.5, 0, 1)
  return Math.max(climbed, nearParting * smoothstep(0.3, 0.6, y))
}

function measureRadius(directionX: number, directionY: number, directionZ: number) {
  let radius = 1.35
  for (let step = 0; step < 24; step++) {
    const distance = headField(
      SCALP_CENTRE[0] + directionX * radius,
      SCALP_CENTRE[1] + directionY * radius,
      SCALP_CENTRE[2] + directionZ * radius,
    )
    if (distance < 0.0008) break
    radius -= distance * 0.95
  }
  return radius
}

export interface Scalp {
  pointAt: (azimuth: number, elevation: number, lift: number) => Point
}

export function surveyScalp(): Scalp {
  const columns = AZIMUTH_STEPS + 1
  const radii = new Float32Array(columns * (HEIGHT_STEPS + 1))
  for (let row = 0; row <= HEIGHT_STEPS; row++) {
    const elevation = mix(LOWEST_ELEVATION, HIGHEST_ELEVATION, row / HEIGHT_STEPS)
    const directionY = Math.sin(elevation)
    const level = Math.cos(elevation)
    for (let column = 0; column <= AZIMUTH_STEPS / 2; column++) {
      const azimuth = (column / AZIMUTH_STEPS) * Math.PI * 2 - Math.PI
      const radius = measureRadius(level * Math.sin(azimuth), directionY, level * Math.cos(azimuth))
      radii[row * columns + column] = radius
      radii[row * columns + AZIMUTH_STEPS - column] = radius
    }
  }
  const radiusAt = (azimuth: number, elevation: number) => {
    const across = clamp((azimuth / (Math.PI * 2) + 0.5) * AZIMUTH_STEPS, 0, AZIMUTH_STEPS - 0.001)
    const upward = clamp(((elevation - LOWEST_ELEVATION) / (HIGHEST_ELEVATION - LOWEST_ELEVATION)) * HEIGHT_STEPS, 0, HEIGHT_STEPS - 0.001)
    const column = Math.floor(across)
    const row = Math.floor(upward)
    const start = row * columns + column
    return mix(
      mix(radii[start], radii[start + 1], across - column),
      mix(radii[start + columns], radii[start + columns + 1], across - column),
      upward - row,
    )
  }
  const pointAt = (azimuth: number, elevation: number, lift: number): Point => {
    const radius = radiusAt(azimuth, elevation) + lift
    const level = Math.cos(elevation)
    return [
      SCALP_CENTRE[0] + level * Math.sin(azimuth) * radius,
      SCALP_CENTRE[1] + Math.sin(elevation) * radius,
      SCALP_CENTRE[2] + level * Math.cos(azimuth) * radius,
    ]
  }
  return { pointAt }
}

export function rootDensity(x: number, y: number, z: number) {
  const nearParting = bump(x, partingAt(z), 0.12) * smoothstep(0.5, 0.8, y)
  const nearForehead = smoothstep(0.2, 0, hairlineDepth(x, y, z)) * smoothstep(0.1, 0.5, z)
  const nearCrown = bump(z, -0.35, 0.25) * smoothstep(0.85, 1.05, y)
  const besideTuck = x > 0 ? bump(z, 0.2, 0.3) * smoothstep(0.75, 0.35, y) : 0
  return clamp(0.32 + 0.68 * nearParting + 0.4 * nearForehead + 0.5 * besideTuck + 0.68 * besideTuckedEar(x, y, z) + 0.5 * nearCrown, 0, 1)
}
