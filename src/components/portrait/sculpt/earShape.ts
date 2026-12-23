import { capsule, ellipsoid, polyline, smoothCarve, smoothPath, smoothUnion } from './fieldMath'
import type { Point } from './fieldMath'

export interface EarPlacement {
  centre: Point
  flare: number
  lean: number
  size: number
}

const HELIX: readonly Point[] = [
  [0.0, -0.035, 0.015],
  [-0.06, 0.02, 0.03],
  [-0.115, 0.095, 0.035],
  [-0.115, 0.19, 0.035],
  [-0.055, 0.275, 0.04],
  [0.04, 0.305, 0.05],
  [0.125, 0.265, 0.06],
  [0.175, 0.17, 0.068],
  [0.182, 0.06, 0.066],
  [0.155, -0.05, 0.056],
  [0.105, -0.145, 0.042],
]
const HELIX_RADII = [0.016, 0.02, 0.024, 0.026, 0.028, 0.03, 0.031, 0.029, 0.026, 0.024, 0.022]

const ANTIHELIX: readonly Point[] = [
  [0.005, 0.2, 0.02],
  [0.06, 0.14, 0.036],
  [0.095, 0.055, 0.044],
  [0.09, -0.04, 0.042],
  [0.05, -0.115, 0.036],
  [0.0, -0.145, 0.034],
]
const ANTIHELIX_RADII = [0.018, 0.026, 0.03, 0.028, 0.026, 0.03]

const ANTIHELIX_FORK: readonly Point[] = [
  [-0.045, 0.135, 0.012],
  [0.01, 0.14, 0.024],
  [0.075, 0.1, 0.038],
]
const ANTIHELIX_FORK_RADII = [0.014, 0.018, 0.024]

const helix = smoothPath(HELIX, HELIX_RADII, 4)
const antihelix = smoothPath(ANTIHELIX, ANTIHELIX_RADII, 4)
const antihelixFork = smoothPath(ANTIHELIX_FORK, ANTIHELIX_FORK_RADII, 3)

export function createEar({ centre, flare, lean, size }: EarPlacement) {
  const [centreX, centreY, centreZ] = centre
  const flareCosine = Math.cos(flare)
  const flareSine = Math.sin(flare)
  const leanCosine = Math.cos(lean)
  const leanSine = Math.sin(lean)
  const zone = {
    inner: centreX - 0.318 * size,
    outer: centreX + 0.432 * size,
    low: centreY - 0.52 * size,
    high: centreY + 0.53 * size,
    behind: centreZ - 0.45 * size,
    front: centreZ + 0.35 * size,
  }

  function toEarSpace(side: number, y: number, z: number): Point {
    const offsetX = side - centreX
    const offsetY = y - centreY
    const offsetZ = z - centreZ
    const backward = -offsetZ * flareCosine + offsetX * flareSine
    const outward = offsetX * flareCosine + offsetZ * flareSine
    return [(backward * leanCosine - offsetY * leanSine) / size, (offsetY * leanCosine + backward * leanSine) / size, outward / size]
  }

  function fromEarSpace(back: number, up: number, outward: number): Point {
    const backward = (back * leanCosine + up * leanSine) * size
    const offsetY = (up * leanCosine - back * leanSine) * size
    const lifted = outward * size
    return [
      centreX + backward * flareSine + lifted * flareCosine,
      centreY + offsetY,
      centreZ - backward * flareCosine + lifted * flareSine,
    ]
  }

  function isNearEar(side: number, y: number, z: number) {
    return side > zone.inner && side < zone.outer && y > zone.low && y < zone.high && z > zone.behind && z < zone.front
  }

  function earField(side: number, y: number, z: number) {
    const [back, up, outward] = toEarSpace(side, y, z)
    const plateLift = outward - 0.012 - 0.12 * Math.max(back, 0)
    let ear = ellipsoid(back - 0.035, up - 0.045, plateLift, 0.155, 0.25, 0.026)
    ear = smoothUnion(ear, ellipsoid(back + 0.005, up + 0.205, outward - 0.026, 0.078, 0.1, 0.03), 0.05)
    ear = smoothUnion(ear, ellipsoid(back + 0.02, up + 0.01, outward + 0.045, 0.12, 0.2, 0.05), 0.04)
    ear = smoothCarve(ear, ellipsoid(back - 0.012, up + 0.035, outward - 0.035, 0.068, 0.1, 0.05), 0.03)
    ear = smoothUnion(ear, polyline(back, up, outward, helix.path, helix.thickness), 0.032)
    ear = smoothUnion(ear, polyline(back, up, outward, antihelix.path, antihelix.thickness), 0.03)
    ear = smoothUnion(ear, polyline(back, up, outward, antihelixFork.path, antihelixFork.thickness), 0.02)
    ear = smoothUnion(ear, capsule(back, up, outward, [-0.1, -0.025, 0.02], [-0.075, -0.1, 0.035], 0.026, 0.028), 0.025)
    return ear * size
  }

  return { toEarSpace, fromEarSpace, isNearEar, earField }
}
