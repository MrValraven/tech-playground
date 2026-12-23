import { bump, capsule, ellipsoid, polyline, smoothCarve, smoothPath, smoothUnion, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'

export const JOINTS = {
  neckBase: [0, -1.77, -0.32],
  sternumNotch: [0, -2.02, 0.1],
  shoulder: [1.5, -2.27, -0.32],
  elbow: [1.98, -4.82, -0.42],
  wrist: [1.72, -6.77, 0.42],
  waistHeight: -4.72,
  hipHeight: -6.32,
} as const

const CLAVICLE: readonly Point[] = [
  [0.12, -2.17, 0.12],
  [0.48, -2.13, 0.1],
  [0.92, -2.08, -0.06],
  [1.38, -2.1, -0.24],
]

const clavicle = smoothPath(CLAVICLE, [0.045, 0.045, 0.048, 0.05], 4)

const TORSO_LIFT = 0.18

export function neckAndTorsoField(side: number, height: number, z: number) {
  const y = height > -1.2 ? height : height - TORSO_LIFT * smoothstep(-1.2, -1.75, height)
  let body = capsule(side, y, z, [0, -0.45, -0.16], [0, -2.1, -0.36], 0.37, 0.385)
  if (y > -0.2) return body
  const throat = capsule(side, y, z, [0, -0.98, 0.12], [0, -1.62, -0.13], 0.2, 0.2)
  body = smoothUnion(body, throat, 0.2)
  body = smoothUnion(body, capsule(side, y, z, [0.36, -0.72, -0.2], [0.08, -2.1, 0.06], 0.085, 0.055), 0.2)
  body = smoothUnion(
    body,
    polyline(side, y, z, [[0.1, -0.7, -0.46], [0.19, -1.4, -0.49], [0.62, -1.95, -0.46], [1.3, -2.22, -0.4]], [0.22, 0.23, 0.26, 0.24], 0.2),
    0.24,
  )
  if (y > -1.5) return body
  let torso = ellipsoid(side, y + 3.15, z + 0.22, 1.27, 1.15, 0.72)
  torso = smoothUnion(torso, capsule(side, y, z, [0.75, -2.55, -0.25], [1.45, -2.46, -0.32], 0.38, 0.36), 0.3)
  torso = smoothUnion(torso, ellipsoid(side, y + 4.8, z + 0.18, 1.02, 1.5, 0.62), 0.5)
  torso = smoothUnion(torso, ellipsoid(side, y + 6.6, z + 0.24, 1.42, 1.15, 0.86), 0.6)
  torso = smoothUnion(torso, ellipsoid(side - 0.58, y + 3.62, z - 0.34, 0.44, 0.46, 0.4), 0.32)
  body = smoothUnion(body, torso, 0.22)
  body = smoothUnion(body, polyline(side, y, z, clavicle.path, clavicle.thickness), 0.19)
  body = smoothCarve(body, ellipsoid(side, y + 2.12, z - 0.3, 0.1, 0.12, 0.1), 0.1)
  body += 0.022 * bump(side, 0.6, 0.32) * bump(y, -1.95, 0.12) * smoothstep(-0.3, 0, z)
  body += 0.012 * bump(side, 0, 0.2) * smoothstep(-2.3, -2.7, y) * smoothstep(0.1, 0.3, z)
  return body
}

export function armField(side: number, y: number, z: number) {
  return polyline(side, y, z, [JOINTS.shoulder, JOINTS.elbow, JOINTS.wrist], [0.38, 0.27, 0.19], 0.15)
}

export function clothedBodyField(x: number, y: number, z: number) {
  const side = Math.abs(x)
  return smoothUnion(neckAndTorsoField(side, y, z), armField(side, y, z), 0.12)
}

export const COAT_ALLOWANCE = 0.16

export function dressedBodyField(x: number, y: number, z: number) {
  const body = clothedBodyField(x, y, z)
  return body - COAT_ALLOWANCE * smoothstep(-1.7, -2.1, y)
}
