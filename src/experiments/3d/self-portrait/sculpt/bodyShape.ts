import { bump, capsule, createCurve, ellipsoid, polyline, smoothCarve, smoothPath, smoothUnion, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'

export const JOINTS = {
  neckBase: [0, -1.77, -0.4],
  sternumNotch: [0, -2.08, 0.16],
  shoulder: [1.97, -2.5, -0.37],
  elbow: [2.09, -5.4, -0.5],
  wrist: [2.23, -8, 0.12],
  waistHeight: -5.2,
  hipHeight: -7.2,
} as const

const CLAVICLE: readonly Point[] = [
  [0.15, -2.2, 0.2],
  [0.6, -2.17, 0.19],
  [1.2, -2.06, -0.02],
  [1.86, -2.06, -0.26],
]

const clavicle = smoothPath(CLAVICLE, [0.055, 0.052, 0.056, 0.06], 4)

const TRUNK = {
  width: createCurve([[-8.2, 1.5], [-7.7, 1.66], [-7.2, 1.7], [-6.6, 1.6], [-6.1, 1.48], [-5.6, 1.43], [-5.2, 1.42], [-4.8, 1.43], [-4.2, 1.49], [-3.6, 1.56], [-3.2, 1.57], [-2.8, 1.45], [-2.5, 1.34], [-2.2, 1.18], [-1.9, 0.95], [-1.4, 0.6]]),
  front: createCurve([[-8.2, 0.4], [-7.2, 0.6], [-6.5, 0.71], [-5.9, 0.73], [-5.2, 0.74], [-4.6, 0.77], [-4, 0.83], [-3.6, 0.85], [-3.2, 0.8], [-2.8, 0.67], [-2.5, 0.48], [-2.2, 0.2], [-1.9, -0.08], [-1.4, -0.4]]),
  back: createCurve([[-8.2, -1.28], [-7.7, -1.48], [-7.2, -1.52], [-6.7, -1.4], [-6.1, -1.22], [-5.6, -1.13], [-5.2, -1.14], [-4.6, -1.2], [-4, -1.27], [-3.4, -1.31], [-3, -1.29], [-2.6, -1.22], [-2.2, -1.11], [-1.9, -1.01], [-1.4, -0.92]]),
  flatness: createCurve([[-8.2, 0.2], [-7.2, 0.25], [-5.2, 0.3], [-3.4, 0.5], [-1.4, 0.25]]),
}

const ARM = {
  centre: createCurve([[-9, 2.26], [-8, 2.23], [-7, 2.17], [-6.2, 2.12], [-5.4, 2.09], [-4.3, 2.05], [-3, 2], [-2.4, 1.97]]),
  depth: createCurve([[-9, 0.32], [-8.5, 0.24], [-8, 0.12], [-7, -0.13], [-6.2, -0.34], [-5.75, -0.44], [-5.4, -0.5], [-4.9, -0.49], [-4.3, -0.45], [-3.7, -0.42], [-3, -0.38], [-2.4, -0.36]]),
  outer: createCurve([[-9, 0.15], [-8.5, 0.18], [-8, 0.22], [-7.6, 0.24], [-7, 0.33], [-6.3, 0.42], [-5.85, 0.45], [-5.4, 0.36], [-4.95, 0.36], [-4.3, 0.44], [-3.75, 0.4], [-3, 0.44], [-2.4, 0.42]]),
  inner: createCurve([[-9, 0.14], [-8.5, 0.17], [-8, 0.21], [-7.6, 0.22], [-7, 0.3], [-6.2, 0.38], [-5.8, 0.4], [-5.4, 0.34], [-4.95, 0.35], [-4.3, 0.44], [-3.4, 0.43], [-2.4, 0.4]]),
  front: createCurve([[-9, 0.36], [-8.5, 0.35], [-8, 0.26], [-7.6, 0.26], [-7, 0.33], [-6.2, 0.43], [-5.8, 0.42], [-5.4, 0.36], [-4.9, 0.47], [-4.3, 0.56], [-3.7, 0.52], [-3, 0.46], [-2.4, 0.44]]),
  back: createCurve([[-9, 0.36], [-8.5, 0.33], [-8, 0.25], [-7.6, 0.26], [-7, 0.33], [-6.2, 0.4], [-5.8, 0.38], [-5.4, 0.38], [-4.9, 0.43], [-4.2, 0.53], [-3.7, 0.56], [-3, 0.5], [-2.4, 0.46]]),
}

const CARVED_SLOPE = 0.94

function ellipseGap(across: number, deep: number, halfAcross: number, halfDeep: number) {
  const scaledAcross = across / halfAcross
  const scaledDeep = deep / halfDeep
  const reach = Math.sqrt(scaledAcross * scaledAcross + scaledDeep * scaledDeep)
  const slopeAcross = scaledAcross / halfAcross
  const slopeDeep = scaledDeep / halfDeep
  const slope = Math.sqrt(slopeAcross * slopeAcross + slopeDeep * slopeDeep)
  return slope < 1e-6 ? -Math.min(halfAcross, halfDeep) : (reach * (reach - 1)) / slope
}

function neckField(side: number, y: number, z: number) {
  let neck = capsule(side, y, z, [0, -0.45, -0.26], [0, -2.1, -0.42], 0.52, 0.55)
  if (y > -0.2) return neck
  neck = smoothUnion(neck, capsule(side, y, z, [0, -1.12, 0.2], [0, -1.8, 0], 0.22, 0.2), 0.2)
  neck = smoothUnion(neck, ellipsoid(side, y + 1.46, z - 0.27, 0.08, 0.11, 0.09), 0.16)
  neck = smoothUnion(neck, capsule(side, y, z, [0.52, -0.82, -0.32], [0.1, -2.12, 0.14], 0.1, 0.07), 0.18)
  const trapezius = polyline(side, y, z, [[0.16, -0.6, -0.66], [0.3, -1.4, -0.66], [0.88, -1.84, -0.6], [1.84, -2.24, -0.44]], [0.28, 0.32, 0.35, 0.29], 0.2)
  neck = smoothUnion(neck, trapezius, 0.24)
  return y > -0.6 ? smoothUnion(neck, ellipsoid(side - 0.8, y + 0.37, z + 0.17, 0.035, 0.07, 0.05), 0.05) : neck
}

function frontRelief(side: number, y: number) {
  const chestEdge = -3.84 + 0.19 * side * side + 0.04 * bump(side, 0, 0.2)
  const chest = smoothstep(chestEdge - 0.16, chestEdge + 0.24, y) * smoothstep(-2.2, -3.1, y) * smoothstep(1.7, 1.05, side)
  const sternum = 1 - 0.42 * bump(side, 0, 0.17)
  const belly = smoothstep(-4, -4.7, y) * smoothstep(-5.9, -5.3, y)
  const midline = -0.02 * bump(side, 0, 0.12) + 0.014 * bump(side, 0.36, 0.26) - 0.014 * bump(side, 0.82, 0.18)
  return 0.105 * chest * sternum + belly * midline
}

function backRelief(side: number, y: number) {
  const spine = -0.06 * bump(side, 0, 0.17) * smoothstep(-2.3, -3, y) * smoothstep(-5.9, -5.1, y)
  const bladeEdge = 0.5 - 0.12 * smoothstep(-2.7, -3.9, y)
  const blade = 0.05 * smoothstep(bladeEdge - 0.16, bladeEdge + 0.2, side) * smoothstep(1.6, 0.95, side) * smoothstep(-4.15, -3.6, y + 0.3 * (side - 0.8)) * smoothstep(-2.2, -2.9, y)
  const columns = 0.03 * bump(side, 0.34, 0.2) * smoothstep(-3.8, -4.8, y) * smoothstep(-5.9, -5.3, y)
  return spine + blade + columns
}

function trunkField(side: number, y: number, z: number) {
  const front = TRUNK.front(y)
  const back = TRUNK.back(y)
  const middle = (front + back) / 2
  const flat = TRUNK.flatness(y)
  let trunk = ellipseGap(Math.max(side - flat, 0), z - middle, TRUNK.width(y) - flat, (front - back) / 2) * CARVED_SLOPE
  if (trunk < 0.5) trunk -= frontRelief(side, y) * smoothstep(-0.1, 0.45, z) + backRelief(side, y) * smoothstep(-0.55, -0.95, z)
  trunk = smoothCarve(trunk, -2.1 - 0.4 * z - y, 0.3)
  return smoothCarve(trunk, y + 8.25, 0.4)
}

function chestField(side: number, y: number, z: number) {
  let torso = trunkField(side, y, z)
  if (y < -4.6) return torso
  torso = smoothUnion(torso, capsule(side, y, z, [0.9, -2.58, -0.32], [1.74, -2.48, -0.36], 0.48, 0.42), 0.34)
  torso = smoothUnion(torso, capsule(side, y, z, [0.5, -2.02, -0.2], [1.4, -2.08, -0.34], 0.19, 0.2), 0.3)
  torso = smoothUnion(torso, polyline(side, y, z, clavicle.path, clavicle.thickness), 0.2)
  return smoothCarve(torso, ellipsoid(side, y + 2.16, z - 0.4, 0.11, 0.13, 0.12), 0.1)
}

export function armField(side: number, y: number, z: number) {
  const across = side - ARM.centre(y)
  const deep = z - ARM.depth(y)
  let limb = ellipseGap(across, deep, across > 0 ? ARM.outer(y) : ARM.inner(y), deep > 0 ? ARM.front(y) : ARM.back(y)) * CARVED_SLOPE
  if (y < -5) return y < -8.6 ? smoothCarve(limb, y + 9, 0.2) : limb
  limb += 0.02 * bump(deep, 0.02, 0.12) * smoothstep(-3.5, -3.9, y) * smoothstep(-5.1, -4.6, y) * smoothstep(0, 0.3, Math.abs(across))
  limb = smoothCarve(limb, -2.5 - y, 0.3)
  const deltoid = smoothUnion(
    ellipsoid(side - 1.9, y + 2.62, z + 0.37, 0.55, 0.6, 0.55),
    ellipsoid(side - 2.03, y + 2.96, z + 0.38, 0.48, 0.86, 0.51),
    0.2,
  )
  return smoothUnion(limb, deltoid, 0.1)
}

function armpitFolds(side: number, y: number, z: number) {
  const chestFold = capsule(side, y, z, [1.46, -2.86, 0.16], [1.84, -2.8, -0.04], 0.17, 0.24)
  const backFold = capsule(side, y, z, [1.48, -3, -0.68], [1.84, -2.86, -0.58], 0.18, 0.24)
  return Math.min(chestFold, backFold)
}

export function legField(side: number, y: number, z: number) {
  return capsule(side, y, z, [0.84, -7.7, -0.36], [0.92, -12, -0.3], 0.84, 0.56)
}

export function torsoWithoutArms(side: number, y: number, z: number) {
  const neck = neckField(side, y, z)
  return y > -1.5 ? neck : smoothUnion(neck, chestField(side, y, z), 0.22)
}

export function neckAndTorsoField(side: number, y: number, z: number) {
  const torso = torsoWithoutArms(side, y, z)
  if (y > -1.5 || side < 0.9) return torso
  const arm = armField(side, y, z)
  return smoothUnion(torso, y < -4.4 ? arm : smoothUnion(arm, armpitFolds(side, y, z), 0.25), 0.03 + 0.25 * smoothstep(-3.9, -3.2, y))
}

export function bodyField(x: number, y: number, z: number) {
  return neckAndTorsoField(Math.abs(x), y, z)
}
