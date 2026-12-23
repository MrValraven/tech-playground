export type FormName = 'sphere' | 'vase' | 'bust'

export type DistanceFunction = (x: number, y: number, z: number) => number

export type ProfilePoint = readonly [radius: number, height: number]

export const FORM_CHOICES = [
  { value: 'sphere', label: 'Sphere' },
  { value: 'vase', label: 'Vase' },
  { value: 'bust', label: 'Bust' },
] as const

export const FORM_TOPS: Record<FormName, number> = { sphere: 2.13, vase: 2.35, bust: 2.5 }

export const SPHERE_RADIUS = 0.54
export const SPHERE_HEIGHT = 1.59

export interface PlinthBlock {
  halfWidth: number
  bottom: number
  top: number
  rounding: number
}

export const PLINTH_BLOCKS: readonly PlinthBlock[] = [
  { halfWidth: 0.52, bottom: 0, top: 0.09, rounding: 0.022 },
  { halfWidth: 0.47, bottom: 0.08, top: 0.15, rounding: 0.03 },
  { halfWidth: 0.42, bottom: 0.13, top: 0.95, rounding: 0.022 },
  { halfWidth: 0.455, bottom: 0.93, top: 0.99, rounding: 0.028 },
  { halfWidth: 0.49, bottom: 0.98, top: 1.06, rounding: 0.022 },
]

function sampleCurve(controls: readonly ProfilePoint[], stepsPerSpan: number) {
  const points: ProfilePoint[] = []
  const controlAt = (index: number) => controls[Math.min(Math.max(index, 0), controls.length - 1)]
  for (let span = 0; span < controls.length - 1; span++) {
    const [before, start, end, after] = [controlAt(span - 1), controlAt(span), controlAt(span + 1), controlAt(span + 2)]
    for (let step = 0; step < stepsPerSpan; step++) {
      const share = step / stepsPerSpan
      const interpolate = (axis: 0 | 1) =>
        0.5 *
        (2 * start[axis] +
          (end[axis] - before[axis]) * share +
          (2 * before[axis] - 5 * start[axis] + 4 * end[axis] - after[axis]) * share * share +
          (3 * start[axis] - before[axis] - 3 * end[axis] + after[axis]) * share * share * share)
      points.push([Math.max(interpolate(0), 0), interpolate(1)])
    }
  }
  points.push(controls[controls.length - 1])
  return points
}

export const COLUMN_TOP = 0.78
export const COLUMN_SHAFT = { bottom: 0.2, top: 0.62, radius: 0.36 }

export const COLUMN_BASE_PROFILE: readonly ProfilePoint[] = [
  [0, 0.005],
  [0.5, 0.005],
  [0.51, 0.015],
  [0.51, 0.065],
  [0.5, 0.075],
  ...sampleCurve([[0.47, 0.075], [0.495, 0.09], [0.505, 0.115], [0.49, 0.14], [0.45, 0.15]], 6),
  ...sampleCurve([[0.42, 0.155], [0.4, 0.17], [0.405, 0.185], [0.42, 0.19]], 6),
  ...sampleCurve([[0.425, 0.19], [0.44, 0.205], [0.43, 0.225], [0.39, 0.23]], 6),
  [0.36, 0.235],
]

export const COLUMN_CAP_PROFILE: readonly ProfilePoint[] = [
  [0.35, 0.6],
  [0.385, 0.605],
  [0.392, 0.615],
  [0.385, 0.627],
  ...sampleCurve([[0.37, 0.63], [0.385, 0.655], [0.43, 0.685], [0.46, 0.7]], 6),
  [0.475, 0.705],
  [0.482, 0.712],
  [0.482, 0.77],
  [0.472, COLUMN_TOP],
  [0, COLUMN_TOP],
]

export const VASE_PROFILE: readonly ProfilePoint[] = [
  [0, 0.782],
  [0.2, 0.782],
  ...sampleCurve([[0.225, 0.785], [0.24, 0.8], [0.225, 0.825], [0.17, 0.845]], 6),
  ...sampleCurve(
    [
      [0.125, 0.87],
      [0.115, 0.905],
      [0.17, 0.955],
      [0.3, 1.09],
      [0.43, 1.29],
      [0.5, 1.5],
      [0.485, 1.68],
      [0.38, 1.83],
      [0.235, 1.92],
      [0.165, 1.99],
      [0.145, 2.08],
      [0.15, 2.17],
      [0.19, 2.255],
      [0.25, 2.3],
    ],
    8,
  ),
  ...sampleCurve([[0.274, 2.302], [0.29, 2.322], [0.282, 2.346], [0.25, 2.354]], 6),
  ...sampleCurve([[0.215, 2.335], [0.15, 2.27], [0.115, 2.18], [0.108, 2.05]], 6),
  [0, 2.04],
]

const COLUMN_FIELD_PROFILE: readonly ProfilePoint[] = [...COLUMN_BASE_PROFILE, ...COLUMN_CAP_PROFILE]

const LIP_CUSHION: readonly ProfilePoint[] = [
  [0.275, 2.285],
  [0.3, 2.308],
  [0.304, 2.335],
  [0.29, 2.36],
  [0.255, 2.368],
  [0, 2.368],
]

const VASE_FIELD_PROFILE: readonly ProfilePoint[] = [
  ...VASE_PROFILE.slice(0, VASE_PROFILE.findIndex(([radius, height]) => height > 2.27 && radius > 0.2)),
  ...LIP_CUSHION,
]

function profileDistance(profile: readonly ProfilePoint[], radius: number, height: number) {
  let closest = Infinity
  let isInside = false
  for (let index = 0; index < profile.length; index++) {
    const [startRadius, startHeight] = profile[index]
    const [endRadius, endHeight] = profile[(index + 1) % profile.length]
    const edgeRadius = endRadius - startRadius
    const edgeHeight = endHeight - startHeight
    const lengthSquared = edgeRadius * edgeRadius + edgeHeight * edgeHeight
    if (startHeight > height !== endHeight > height) {
      const crossing = startRadius + ((height - startHeight) / edgeHeight) * edgeRadius
      if (radius < crossing) isInside = !isInside
    }
    if (lengthSquared === 0 || (startRadius === 0 && endRadius === 0)) continue
    const share = Math.min(
      Math.max(((radius - startRadius) * edgeRadius + (height - startHeight) * edgeHeight) / lengthSquared, 0),
      1,
    )
    closest = Math.min(
      closest,
      Math.hypot(radius - startRadius - edgeRadius * share, height - startHeight - edgeHeight * share),
    )
  }
  return isInside ? -closest : closest
}

const TABLE_CELL = 0.0125
const TABLE_COLUMNS = 130
const TABLE_ROWS = 260

function createLatheDistance(profile: readonly ProfilePoint[]): DistanceFunction {
  const table = new Float32Array(TABLE_COLUMNS * TABLE_ROWS)
  for (let row = 0; row < TABLE_ROWS; row++) {
    for (let column = 0; column < TABLE_COLUMNS; column++) {
      table[row * TABLE_COLUMNS + column] = profileDistance(profile, column * TABLE_CELL, row * TABLE_CELL)
    }
  }
  return (x, y, z) => {
    const across = Math.min(Math.hypot(x, z) / TABLE_CELL, TABLE_COLUMNS - 1.001)
    const upward = Math.min(Math.max(y / TABLE_CELL, 0), TABLE_ROWS - 1.001)
    const column = Math.floor(across)
    const row = Math.floor(upward)
    const columnShare = across - column
    const rowShare = upward - row
    const index = row * TABLE_COLUMNS + column
    const lower = table[index] * (1 - columnShare) + table[index + 1] * columnShare
    const upper = table[index + TABLE_COLUMNS] * (1 - columnShare) + table[index + TABLE_COLUMNS + 1] * columnShare
    return lower * (1 - rowShare) + upper * rowShare
  }
}

function plinthDistance(x: number, y: number, z: number) {
  let closest = Infinity
  for (const { halfWidth, bottom, top, rounding } of PLINTH_BLOCKS) {
    const acrossX = Math.abs(x) - halfWidth + rounding
    const acrossZ = Math.abs(z) - halfWidth + rounding
    const upward = Math.abs(y - (top + bottom) / 2) - (top - bottom) / 2 + rounding
    const outside = Math.hypot(Math.max(acrossX, 0), Math.max(upward, 0), Math.max(acrossZ, 0))
    const inside = Math.min(Math.max(acrossX, acrossZ, upward), 0)
    closest = Math.min(closest, outside + inside - rounding)
  }
  return closest
}

function smoothUnion(first: number, second: number, blend: number) {
  const overlap = Math.max(blend - Math.abs(first - second), 0) / blend
  return Math.min(first, second) - overlap * overlap * blend * 0.25
}

function smoothCarve(body: number, cutter: number, blend: number) {
  return -smoothUnion(-body, cutter, blend)
}

function ellipsoidDistance(x: number, y: number, z: number, radiusX: number, radiusY: number, radiusZ: number) {
  const scaled = Math.hypot(x / radiusX, y / radiusY, z / radiusZ)
  const gradient = Math.hypot(x / (radiusX * radiusX), y / (radiusY * radiusY), z / (radiusZ * radiusZ))
  if (gradient < 1e-6) return -Math.min(radiusX, radiusY, radiusZ)
  return (scaled * (scaled - 1)) / gradient
}

function taperedCapsuleDistance(
  x: number,
  y: number,
  z: number,
  start: readonly [number, number, number],
  end: readonly [number, number, number],
  startRadius: number,
  endRadius: number,
) {
  const axisX = end[0] - start[0]
  const axisY = end[1] - start[1]
  const axisZ = end[2] - start[2]
  const share = Math.min(
    Math.max(
      ((x - start[0]) * axisX + (y - start[1]) * axisY + (z - start[2]) * axisZ) /
        (axisX * axisX + axisY * axisY + axisZ * axisZ),
      0,
    ),
    1,
  )
  return (
    Math.hypot(x - start[0] - axisX * share, y - start[1] - axisY * share, z - start[2] - axisZ * share) -
    startRadius -
    (endRadius - startRadius) * share
  )
}

function hairDistance(x: number, y: number, z: number) {
  const side = Math.abs(x)
  const sweep = Math.atan2(side, y - 2.12) * 3.2 + z * 9
  const strands = 0.0035 * Math.sin(sweep * 7) + 0.0018 * Math.sin(sweep * 17 + z * 12)
  const parting = 0.012 * Math.exp(-((x / 0.012) ** 2)) * Math.min(Math.max((z + 0.12) * 8, 0), 1)
  const mass = ellipsoidDistance(x, y - 2.245, z + 0.045, 0.226, 0.24, 0.255) + strands + parting
  const hairline = (z - 0.13) * 0.86 - (y - 2.33) * 0.6 + side * 0.42
  const nape = 2.13 - y - (z + 0.05) * 0.5
  const cap = -smoothUnion(smoothUnion(-mass, -hairline, 0.02), -nape, 0.03)
  const coil = Math.hypot(Math.hypot(x, y - 2.235) - 0.052, z + 0.325) - 0.05
  const turns = 0.004 * Math.sin(Math.atan2(y - 2.235, x) * 9 + (z + 0.325) * 60)
  const knot = smoothUnion(coil + turns, ellipsoidDistance(x, y - 2.235, z + 0.33, 0.05, 0.05, 0.05), 0.03)
  return smoothUnion(cap, knot, 0.02)
}

export function headAndShouldersDistance(x: number, y: number, z: number) {
  const side = Math.abs(x)
  let shape = ellipsoidDistance(x, y - 2.235, z + 0.03, 0.205, 0.235, 0.25)
  shape = smoothUnion(shape, ellipsoidDistance(x, y - 2.1, z - 0.075, 0.135, 0.185, 0.14), 0.12)
  shape = smoothCarve(shape, ellipsoidDistance(side - 0.085, y - 2.175, z - 0.255, 0.062, 0.034, 0.06), 0.05)
  shape = smoothUnion(shape, ellipsoidDistance(side - 0.078, y - 2.165, z - 0.168, 0.042, 0.022, 0.03), 0.018)
  shape = smoothUnion(
    shape,
    taperedCapsuleDistance(x, y, z, [0, 2.215, 0.205], [0, 2.095, 0.252], 0.012, 0.022),
    0.035,
  )
  shape = smoothUnion(shape, ellipsoidDistance(side - 0.018, y - 2.09, z - 0.232, 0.018, 0.013, 0.02), 0.02)
  shape = smoothUnion(shape, ellipsoidDistance(x, y - 2.036, z - 0.207, 0.042, 0.011, 0.016), 0.014)
  shape = smoothUnion(shape, ellipsoidDistance(x, y - 2.013, z - 0.203, 0.034, 0.012, 0.017), 0.012)
  shape = smoothUnion(shape, ellipsoidDistance(x, y - 1.96, z - 0.178, 0.045, 0.034, 0.035), 0.05)
  shape = smoothUnion(shape, hairDistance(x, y, z), 0.008)

  let torso = taperedCapsuleDistance(x, y, z, [0, 2.06, -0.045], [0, 1.66, -0.075], 0.088, 0.115)
  torso = smoothUnion(torso, taperedCapsuleDistance(side, y, z, [0, 1.62, -0.07], [0.29, 1.53, -0.09], 0.1, 0.092), 0.13)
  torso = smoothUnion(torso, ellipsoidDistance(x, y - 1.44, z + 0.03, 0.29, 0.25, 0.165), 0.12)
  torso = smoothCarve(torso, taperedCapsuleDistance(side, y, z, [0.05, 1.612, 0.088], [0.2, 1.648, 0.04], 0.001, 0.001), 0.05)
  const lowerCut = 1.27 + 0.9 * x * x - y
  torso = -smoothUnion(-torso, -lowerCut, 0.05)
  shape = smoothUnion(shape, torso, 0.045)
  return shape
}

export const BUST_BOUNDS = { minimum: [-0.5, 1.2, -0.5], maximum: [0.5, 2.55, 0.4], cell: 0.0075 } as const

export const SOCLE_PROFILE: readonly ProfilePoint[] = [
  [0, 1.062],
  [0.235, 1.062],
  ...sampleCurve([[0.245, 1.07], [0.25, 1.09], [0.235, 1.11], [0.2, 1.118]], 6),
  ...sampleCurve([[0.165, 1.125], [0.115, 1.16], [0.1, 1.22], [0.115, 1.29], [0.14, 1.33]], 8),
  [0, 1.33],
]

function createSphereForm(): DistanceFunction {
  return (x, y, z) => Math.min(plinthDistance(x, y, z), Math.hypot(x, y - SPHERE_HEIGHT, z) - SPHERE_RADIUS)
}

function createVaseForm(): DistanceFunction {
  const columnDistance = createLatheDistance(COLUMN_FIELD_PROFILE)
  const vaseDistance = createLatheDistance(VASE_FIELD_PROFILE)
  return (x, y, z) => Math.min(columnDistance(x, y, z), vaseDistance(x, y, z))
}

function createBustForm(): DistanceFunction {
  const socleDistance = createLatheDistance(SOCLE_PROFILE)
  return (x, y, z) =>
    Math.min(plinthDistance(x, y, z), socleDistance(x, y, z), headAndShouldersDistance(x, y, z))
}

export const FORM_FIELD_CREATORS: Record<FormName, () => DistanceFunction> = {
  sphere: createSphereForm,
  vase: createVaseForm,
  bust: createBustForm,
}
