import type { HairGrid } from '../../../../components/portrait/hair/restField'
import { clamp, createCurve, mix, smoothUnion } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { neckAndTorsoField } from '../sculpt/bodyShape'
import { faceField } from '../sculpt/figureField'

export const HAIR_GRID: HairGrid = { low: [-1.55, -1.2, -1.6], cell: 0.055, columns: 57, rows: 58, depths: 56 }
export const LOWEST_ELEVATION = -1

const CENTRE: Point = [0, 0.2, -0.03]
const MIDLINE_ROUNDING = 0.022
const AZIMUTH_STEPS = 72
const ELEVATION_STEPS = 72
const EDGE_STEPS = 150

const edgeHeight = createCurve([
  [0, 0.798],
  [0.22, 0.794],
  [0.45, 0.772],
  [0.58, 0.752],
  [0.7, 0.728],
  [0.82, 0.7],
  [0.95, 0.654],
  [1.06, 0.616],
  [1.14, 0.576],
  [1.21, 0.548],
  [1.35, 0.57],
  [1.6, 0.575],
  [1.76, 0.54],
  [1.88, 0.43],
  [1.98, 0.18],
  [2.08, -0.14],
  [2.22, -0.44],
  [2.42, -0.64],
  [2.65, -0.72],
  [3.15, -0.74],
])

export function headField(x: number, y: number, z: number) {
  const side = Math.sqrt(x * x + MIDLINE_ROUNDING * MIDLINE_ROUNDING)
  const face = faceField(side, y, z)
  return y > 0.3 ? face : smoothUnion(face, neckAndTorsoField(side, y, z), 0.1)
}

export function azimuthAt(x: number, z: number) {
  return Math.atan2(x - CENTRE[0], z - CENTRE[2])
}

function measureRadius(directionX: number, directionY: number, directionZ: number) {
  let radius = 1.35
  for (let step = 0; step < 24; step++) {
    const distance = headField(CENTRE[0] + directionX * radius, CENTRE[1] + directionY * radius, CENTRE[2] + directionZ * radius)
    if (distance < 0.0008) break
    radius -= distance * 0.95
  }
  return radius
}

export interface ScalpMap {
  pointAt: (azimuth: number, elevation: number, lift: number) => Point
  depthInside: (x: number, y: number, z: number) => number
}

export function surveyScalp(): ScalpMap {
  const columns = AZIMUTH_STEPS + 1
  const radii = new Float32Array(columns * (ELEVATION_STEPS + 1))
  for (let row = 0; row <= ELEVATION_STEPS; row++) {
    const elevation = mix(LOWEST_ELEVATION, Math.PI / 2, row / ELEVATION_STEPS)
    for (let column = 0; column <= AZIMUTH_STEPS; column++) {
      const azimuth = (column / AZIMUTH_STEPS) * Math.PI
      const level = Math.cos(elevation)
      radii[row * columns + column] = measureRadius(level * Math.sin(azimuth), Math.sin(elevation), level * Math.cos(azimuth))
    }
  }

  const radiusAt = (azimuth: number, elevation: number) => {
    const across = clamp((Math.abs(azimuth) / Math.PI) * AZIMUTH_STEPS, 0, AZIMUTH_STEPS - 0.001)
    const upward = clamp(((elevation - LOWEST_ELEVATION) / (Math.PI / 2 - LOWEST_ELEVATION)) * ELEVATION_STEPS, 0, ELEVATION_STEPS - 0.001)
    const column = Math.floor(across)
    const row = Math.floor(upward)
    const start = row * columns + column
    const lower = mix(radii[start], radii[start + 1], across - column)
    const upper = mix(radii[start + columns], radii[start + columns + 1], across - column)
    return mix(lower, upper, upward - row)
  }

  const pointAt = (azimuth: number, elevation: number, lift: number): Point => {
    const radius = radiusAt(azimuth, elevation) + lift
    const level = Math.cos(elevation) * radius
    return [CENTRE[0] + level * Math.sin(azimuth), CENTRE[1] + Math.sin(elevation) * radius, CENTRE[2] + level * Math.cos(azimuth)]
  }

  const edge = new Float32Array((EDGE_STEPS + 1) * 3)
  for (let step = 0; step <= EDGE_STEPS; step++) {
    const azimuth = (step / EDGE_STEPS) * Math.PI
    const height = edgeHeight(azimuth)
    let low = LOWEST_ELEVATION
    let high = Math.PI / 2
    for (let halving = 0; halving < 14; halving++) {
      const middle = (low + high) / 2
      if (pointAt(azimuth, middle, 0)[1] < height) low = middle
      else high = middle
    }
    edge.set(pointAt(azimuth, low, 0), step * 3)
  }

  const depthInside = (x: number, y: number, z: number) => {
    const side = Math.abs(x)
    let nearest = Infinity
    for (let offset = 0; offset < edge.length; offset += 3) {
      const gapX = edge[offset] - side
      const gapY = edge[offset + 1] - y
      const gapZ = edge[offset + 2] - z
      const gap = gapX * gapX + gapY * gapY + gapZ * gapZ
      if (gap < nearest) nearest = gap
    }
    const distance = Math.sqrt(nearest)
    return y > edgeHeight(Math.abs(azimuthAt(x, z))) ? distance : -distance
  }

  return { pointAt, depthInside }
}
