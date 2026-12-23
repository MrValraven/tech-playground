import { bump, createCurve, mix, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Slope } from '../../../../components/portrait/hair/restField'
import { azimuthAt } from './scalpMap'

const backThickness = createCurve([
  [-0.8, 0.012],
  [-0.55, 0.04],
  [-0.23, 0.08],
  [0.05, 0.115],
  [0.4, 0.195],
  [0.7, 0.25],
  [1, 0.275],
  [1.4, 0.24],
])

export function thicknessAt(x: number, y: number, z: number) {
  const around = Math.abs(azimuthAt(x, z))
  const atCorner = smoothstep(0, 0.3, z) * smoothstep(0.3, 0.55, Math.abs(x))
  const onTop = smoothstep(mix(0.62, 0.86, atCorner), mix(1.02, 1.26, atCorner), y)
  const atFront = smoothstep(0.05, 0.45, z) * onTop
  const sideThickness = mix(0.05, 0.165, smoothstep(1.05, 1.8, around))
  const behind = smoothstep(1.6, 2.1, around)
  const beside = mix(sideThickness, backThickness(y), behind)
  const above = mix(mix(0.18, 0.23, smoothstep(0.3, 0.65, Math.abs(x))), mix(0.2, 0.28, smoothstep(0, -0.35, x)), atFront)
  const sideways = smoothstep(0.35, 0.7, Math.abs(x)) * smoothstep(-0.2, 0.3, y)
  const lopsidedness = x > 0 ? 0.08 * smoothstep(0.15, -0.15, z) : -0.06
  return mix(beside, above, onTop) * (1 + lopsidedness * sideways)
}

export function lengthAt(x: number, y: number, z: number, depth: number) {
  const around = Math.abs(azimuthAt(x, z))
  const atFront = smoothstep(0, 0.42, z) * smoothstep(0.55, 0.8, y)
  const below = backLength(y)
  const above = mix(mix(0.72, 0.9, smoothstep(-0.2, -0.6, z)), 0.94, atFront)
  const full = mix(mix(0.44, below, smoothstep(1.7, 2.2, around)), above, smoothstep(0.6, 0.95, y))
  const isUndercut = smoothstep(1.05, 1.25, around)
  const isBehindEar = smoothstep(1.8, 1.98, around)
  const shortest = mix(mix(0.5, 0.2, isUndercut), mix(0.55, 0.8, smoothstep(2.3, 2.6, around)), isBehindEar)
  return full * mix(shortest, 1, smoothstep(0, mix(0.08, 0.2, isUndercut), depth))
}

const backLength = createCurve([
  [-0.8, 0.07],
  [-0.6, 0.14],
  [-0.35, 0.3],
  [0, 0.52],
  [0.35, 0.7],
  [0.7, 0.82],
])

export function combAt(x: number, y: number, z: number, target: Slope) {
  const side = Math.sign(x) || 1
  const reach = Math.abs(x)
  const behind = smoothstep(-0.35, -0.8, z)
  const beside = smoothstep(0.35, 0.72, reach) * smoothstep(1.05, 0.7, y)
  const atRightFront = smoothstep(-0.05, -0.45, x) * smoothstep(-0.05, 0.35, z)
  const topX = 0.16 + 0.2 * x - 0.14 * atRightFront
  const topZ = mix(-1, -0.9, atRightFront)
  const sideY = mix(-0.12, -0.85, smoothstep(0.15, -0.35, z))
  target.x = mix(mix(topX, 0.1 * side, beside), (0.26 * bump(y, 0.95, 0.35) - 0.1 * smoothstep(0.1, -0.5, y)) * x + 0.18 * bump(y, 1.12, 0.14), behind)
  target.y = mix(mix(-0.05, sideY, beside), -1, behind)
  target.z = mix(mix(topZ, -0.85, beside), -0.3 * smoothstep(0.7, 1.1, y), behind)
}
