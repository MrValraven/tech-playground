import { clamp, smoothPath } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import type { OutlinePoint } from '../../../../components/portrait/jewellery/meshParts'
import { normalised } from '../../../../components/portrait/sculpt/vectors'
import { projectToSkin, skinField } from '../sculpt/figureField'

export const RIM_WIRE = 0.0062

const LENS = { halfWidth: 0.244, riseToTop: 0.213, dropToBottom: 0.271, topPower: 2, bottomPower: 2.09 }
const LENS_CENTRE: Point = [0.356, -0.056, 0.868]
const FORWARD_TILT = 0.22
const FACE_WRAP = 0.1
export const LENS_CURVE_RADIUS = 1.35
const RIM_CLEARANCE = 0.012 + RIM_WIRE

export function lensOutline(angle: number): OutlinePoint {
  const across = Math.sin(angle)
  const upward = Math.cos(angle)
  const isAboveCentre = upward > 0
  const power = isAboveCentre ? LENS.topPower : LENS.bottomPower
  const reach = (Math.abs(across) ** power + Math.abs(upward) ** power) ** (-1 / power)
  return [across * reach * LENS.halfWidth, upward * reach * (isAboveCentre ? LENS.riseToTop : LENS.dropToBottom)]
}

export function lensDepth(across: number, upward: number) {
  return -(across * across + upward * upward) / (2 * LENS_CURVE_RADIUS)
}

export function turnedWithLens([across, upward, forward]: Point): Point {
  const wrappedAcross = across * Math.cos(FACE_WRAP) + forward * Math.sin(FACE_WRAP)
  const wrappedForward = -across * Math.sin(FACE_WRAP) + forward * Math.cos(FACE_WRAP)
  return [
    wrappedAcross,
    upward * Math.cos(FORWARD_TILT) - wrappedForward * Math.sin(FORWARD_TILT),
    upward * Math.sin(FORWARD_TILT) + wrappedForward * Math.cos(FORWARD_TILT),
  ]
}

function findSlideForward() {
  let slide = 0
  for (let attempt = 0; attempt < 40; attempt++) {
    let clearance = Infinity
    for (let step = 0; step < 72; step++) {
      const [x, y, z] = placeWithSlide([...lensOutline((step / 72) * Math.PI * 2), 0], slide)
      clearance = Math.min(clearance, skinField(x, y, z))
    }
    if (clearance >= RIM_CLEARANCE) break
    slide += 0.004
  }
  return slide
}

function placeWithSlide(point: Point, slide: number): Point {
  const [x, y, z] = turnedWithLens(point)
  return [x + LENS_CENTRE[0], y + LENS_CENTRE[1], z + LENS_CENTRE[2] + slide]
}

const SLIDE_FORWARD = findSlideForward()

export function placedOnLens(across: number, upward: number, forward = 0): Point {
  return placeWithSlide([across, upward, lensDepth(across, upward) + forward], SLIDE_FORWARD)
}

export function rimPoint(degrees: number): Point {
  return placedOnLens(...lensOutline((degrees * Math.PI) / 180))
}

export function lensNormal(across: number, upward: number): Point {
  return normalised(turnedWithLens([across / LENS_CURVE_RADIUS, upward / LENS_CURVE_RADIUS, 1]))
}

const TEMPLE_WIRE = 0.0062
const TIP_THICKNESS = 0.0118
const TEMPLE_ROUTE: readonly Point[] = [
  [0.633, 0.01, 0.786],
  [0.676, 0.022, 0.64],
  [0.722, 0.035, 0.48],
  [0.785, 0.052, 0.28],
  [0.842, 0.07, 0.1],
  [0.874, 0.087, -0.06],
  [0.889, 0.103, -0.19],
  [0.899, 0.116, -0.295],
  [0.905, 0.094, -0.39],
  [0.9, 0.012, -0.462],
  [0.876, -0.09, -0.497],
  [0.846, -0.19, -0.528],
]
const TIP_START_DEPTH = -0.07
const HINGE_DEPTH = 0.76

function clearedOfSkin([x, y, z]: Point, clearance: number): Point {
  let side = x
  for (let step = 0; step < 24; step++) {
    const missing = clearance - skinField(side, y, z)
    if (missing <= 0.0004) break
    side += missing * 0.7
  }
  return [side, y, z]
}

export function traceTemple() {
  const smooth = smoothPath(TEMPLE_ROUTE, TEMPLE_ROUTE.map(() => 1), 14)
  const path = smooth.path.map(point => (point[2] > 0.62 || point[2] < TIP_START_DEPTH ? point : clearedOfSkin(point, 0.024)))
  const reaches = path.map((point, index) => {
    const isPastEar = point[2] < TIP_START_DEPTH
    if (!isPastEar) return TEMPLE_WIRE
    const travelled = clamp((TIP_START_DEPTH - point[2]) / 0.03, 0, 1)
    const isClosing = path.length - 1 - index
    const closing = isClosing < 5 ? Math.sqrt(1 - ((5 - isClosing) / 5.2) ** 2) : 1
    return (TEMPLE_WIRE + 0.0012 + (TIP_THICKNESS - TEMPLE_WIRE - 0.0012) * travelled) * closing
  })
  const isTip = path.map(point => point[2] < TIP_START_DEPTH)
  return { path, reaches, isTip, hinge: [TEMPLE_ROUTE[0][0], TEMPLE_ROUTE[0][1], HINGE_DEPTH] as Point }
}

export function restingPlaceOfPad() {
  return projectToSkin(0.142, -0.15, 1)
}
