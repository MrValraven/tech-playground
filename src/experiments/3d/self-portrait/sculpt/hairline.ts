import { bump, clamp, createCurve, mix, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import { lips } from './figureField'
import { TIAGO_FEATURES } from './tiagoFeatures'

const browHeight = createCurve(TIAGO_FEATURES.brows.height)
const browHalfDepth = createCurve(TIAGO_FEATURES.brows.halfDepth)

const beardTop = createCurve([
  [0, -0.55],
  [0.06, -0.54],
  [0.13, -0.54],
  [0.23, -0.558],
  [0.34, -0.548],
  [0.41, -0.573],
  [0.46, -0.625],
  [0.53, -0.657],
  [0.63, -0.648],
  [0.73, -0.606],
  [0.84, -0.565],
  [0.99, -0.515],
  [1.1, -0.48],
  [1.2, -0.395],
  [1.27, -0.12],
  [1.31, 0.12],
])

const templeEdge = createCurve([
  [-0.2, 0.25],
  [0.05, 0.21],
  [0.13, 0.21],
  [0.22, 0.24],
  [0.29, 0.3],
  [0.36, 0.33],
  [0.46, 0.31],
  [0.55, 0.265],
  [0.63, 0.33],
  [0.7, 0.42],
  [0.78, 0.485],
  [0.87, 0.52],
  [0.98, 0.5],
])

const scalpFloor = createCurve([
  [-1.3, -0.82],
  [-0.9, -0.8],
  [-0.7, -0.7],
  [-0.56, -0.55],
  [-0.46, -0.42],
  [-0.36, -0.2],
  [-0.28, 0.1],
  [-0.08, 0.04],
  [0.02, -0.16],
  [0.3, -0.18],
])

function aroundLips(side: number, y: number, z: number) {
  if (z < 0.5) return 1
  const offset = y - lips.lipSeam(side)
  const beyondEdge = offset > 0 ? offset - lips.upperLipHeight(side) : -offset - lips.lowerLipHeight(side)
  const beyondCorner = side - TIAGO_FEATURES.mouth.halfWidth
  return smoothstep(-0.004, offset > 0 ? 0.014 : 0.034, Math.max(beyondEdge, beyondCorner))
}

export function beardDensity(side: number, y: number, z: number) {
  if (y > 0.16 || y < -1.34) return 0
  const turn = Math.atan2(side, z)
  const sideburnSoftness = smoothstep(1.02, 1.22, turn)
  const belowTop = smoothstep(0.015 + 0.05 * sideburnSoftness, -0.035 - 0.13 * sideburnSoftness, y - beardTop(clamp(turn, 0, 1.31)))
  const backLimit = mix(-0.12, 0.42, smoothstep(-0.72, -1.24, y))
  const inFront = smoothstep(backLimit - 0.012, backLimit + 0.035, z)
  const aboveNeckline = smoothstep(-1.31, -1.27, y)
  const onMoustache = smoothstep(-0.75, -0.69, y) * smoothstep(0.36, 0.28, side) * smoothstep(0.5, 0.65, z)
  const centre = bump(side, 0, 0.24) * smoothstep(0.4, 0.6, z)
  const besideMouth = 0.6 * bump(side, 0.41, 0.07) * bump(y, -0.66, 0.1)
  const underCorner = 0.86 * bump(side, 0.27, 0.13) * bump(y, -0.855, 0.075)
  return belowTop * inFront * aboveNeckline * aroundLips(side, y, z) * Math.max(1 - besideMouth - underCorner, 0) * (0.6 + 0.4 * Math.max(centre, onMoustache))
}

export function scalpDensity(side: number, y: number, z: number) {
  if (y < -0.9) return 0
  const behindEdge = smoothstep(0.02, -0.05, z - templeEdge(clamp(y, -0.2, 0.98)))
  const aboveFloor = smoothstep(-0.02, 0.05, y - scalpFloor(clamp(z, -1.3, 0.3)))
  const onSide = smoothstep(0.3, 0.5, Math.hypot(side, Math.min(z, 0)))
  const beneathLongHair = smoothstep(0.6, 0.72, y) + smoothstep(-0.5, -0.62, z) * smoothstep(-0.35, -0.2, y)
  const fade = 0.72 + 0.28 * smoothstep(0.12, 0.5, y - 0.22 * (z - 0.1))
  return behindEdge * aboveFloor * onSide * fade * (1 - 0.8 * Math.min(beneathLongHair, 1))
}

export function browDensity(side: number, y: number, z: number) {
  const { start, end } = TIAGO_FEATURES.brows
  if (z < 0.4 || side < start - 0.02 || side > end + 0.02 || y < 0 || y > 0.4) return 0
  const ends = smoothstep(start - 0.02, start + 0.07, side) * smoothstep(end + 0.02, end - 0.05, side)
  return 0.8 * bump(y, browHeight(side) + 0.012, browHalfDepth(side) + 0.012) * ends
}
