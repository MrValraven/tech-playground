import { CatmullRomCurve3, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { PROPORTIONS } from '../arranging/proportions'
import { mixRgb, rgb } from '../engine/colour'
import type { Rgb } from '../engine/colour'
import type { SolidPart } from '../engine/flowerModel'
import type { Random } from '../engine/random'
import { blend, clampShare, easeBetween, gridGeometry, weldSeamNormals } from './surfaceGrid'

const ROSE = rgb('#c48a8e')
const SELVEDGE = rgb('#dfb3b2')
const ROSE_DEEP = rgb('#ae7078')
const KNOT = new Vector3(0.015, PROPORTIONS.bindingHeight - 0.015, 0.315)
const RIBBON_WIDTH = 0.25
const STRIP_SIDES = [-1, -0.94, -0.9, -0.7, -0.47, -0.23, 0, 0.23, 0.47, 0.7, 0.9, 0.94, 1]
const BAND_SIDES = [-1, -0.94, -0.88, -0.5, 0, 0.5, 0.88, 0.94, 1]

interface RibbonKey {
  at: [number, number, number]
  twist: number
  gather: number
}

interface RibbonPath {
  keys: RibbonKey[]
  reference: Vector3
  segments: number
  forkDepth: number
  foldPhase: number
  width: number
  size: number
}

function keyedValue(values: number[], share: number) {
  const place = clampShare(share) * (values.length - 1)
  const index = Math.min(Math.floor(place), values.length - 2)
  const step = place - index
  const before = values[Math.max(index - 1, 0)]
  const from = values[index]
  const to = values[index + 1]
  const after = values[Math.min(index + 2, values.length - 1)]
  const squared = step * step
  return (
    from +
    0.5 * step * (to - before) +
    squared * (before - 2.5 * from + 2 * to - 0.5 * after) +
    squared * step * (1.5 * (from - to) + 0.5 * (after - before))
  )
}

function ribbonStrip(path: RibbonPath): BufferGeometry {
  const waypoints = path.keys.map((key) => new Vector3(...key.at).multiplyScalar(path.size).add(KNOT))
  const curve = new CatmullRomCurve3(waypoints, false, 'centripetal')
  const twists = path.keys.map((key) => key.twist)
  const gathers = path.keys.map((key) => key.gather)
  const acrossSegments = STRIP_SIDES.length - 1
  const length = curve.getLength()
  return gridGeometry(acrossSegments, path.segments, (column, row) => {
    const side = STRIP_SIDES[column]
    const fork = path.forkDepth * (1 - Math.abs(side))
    const share = (row / path.segments) * (1 - fork / length)
    const centre = curve.getPoint(share)
    const ahead = curve.getTangent(share)
    const across = path.reference.clone().addScaledVector(ahead, -path.reference.dot(ahead)).normalize()
    across.applyAxisAngle(ahead, keyedValue(twists, share))
    const facing = new Vector3().crossVectors(across, ahead)
    const gather = clampShare(keyedValue(gathers, share))
    const halfWidth = path.width * 0.5 * blend(1, 0.27, gather)
    const pleat = Math.cos(side * 7.2 + path.foldPhase) * 0.6 + Math.cos(side * 12.5 + path.foldPhase * 2.3) * 0.4
    const bowing = (side * side - 0.4) * 0.018 - (Math.abs(side) > 0.98 ? 0.0045 : 0)
    const offset = pleat * gather * path.width * 0.1 + bowing
    const point = centre.addScaledVector(across, side * halfWidth).addScaledVector(facing, offset)
    return { point, u: share * length, v: side * 0.5 + 0.5 }
  })
}

function bindingBand(index: number, random: Random): BufferGeometry {
  const columns = 64
  const rows = BAND_SIDES.length - 1
  const centre = [-0.05, 0.05, 0.012, -0.016][index]
  const slant = random.around(0, 0.022)
  const phase = random.between(0, Math.PI * 2)
  const width = random.between(0.105, 0.125)
  const geometry = gridGeometry(columns, rows, (column, row) => {
    const around = (column / columns) * Math.PI * 2 + Math.PI
    const side = BAND_SIDES[row]
    const crease = Math.cos(side * 5 + phase + Math.sin(around * 2 + phase) * 0.8) * 0.0035
    const offset = centre + slant * Math.sin(around + phase) + side * width * 0.5
    const flare = Math.max(Math.abs(offset) - 0.05, 0) * 0.45
    const radius = 0.234 + index * 0.007 + flare + crease - side * side * 0.006
    const height = PROPORTIONS.bindingHeight + offset
    return {
      point: new Vector3(Math.sin(around) * radius, height, Math.cos(around) * radius),
      u: around * radius,
      v: side * 0.5 + 0.5,
    }
  })
  return weldSeamNormals(geometry, columns, rows)
}

function knotBand(random: Random): BufferGeometry {
  const columns = 18
  const rows = 26
  const phase = random.between(0, 6)
  return gridGeometry(columns, rows, (column, row) => {
    const side = (column / columns) * 2 - 1
    const around = (row / rows) * Math.PI * 2 + Math.PI
    const reach = Math.abs(side)
    const pinch = 1 - 0.2 * Math.pow(reach, 2.4) - 0.72 * Math.pow(easeBetween(0.7, 1, reach), 1.5)
    const crease = Math.cos(side * 6.5 + phase + Math.sin(around) * 0.5) * 0.006
    const tall = (0.088 + crease) * pinch
    const deep = (0.08 + crease) * pinch
    const point = new Vector3(
      side * 0.082 * (1 + 0.1 * Math.sin(around * 2)) + Math.sin(around) * 0.012,
      Math.sin(around) * tall,
      Math.cos(around) * deep + 0.016,
    ).add(KNOT)
    return { point, u: around * 0.08, v: 0.5 + side * 0.4 }
  })
}

function satinPart(geometry: BufferGeometry, random: Random): SolidPart {
  const depth = random.between(0, 0.3)
  const colour = (_position: Vector3, _normal: Vector3, _u: number, across: number): Rgb =>
    mixRgb(mixRgb(ROSE, ROSE_DEEP, depth), SELVEDGE, easeBetween(0.91, 0.94, Math.abs(across * 2 - 1)))
  return { geometry, colour, finish: 'satin', translucency: 0.22, gloss: 0.5, sheen: 0.45 }
}

const TOWARD_VIEWER = new Vector3(0, 0.78, 0.62)
const LEVEL = new Vector3(1, 0, 0)

function bowPaths(random: Random): RibbonPath[] {
  const phase = () => random.between(0, 6)
  return [
    {
      reference: TOWARD_VIEWER,
      width: RIBBON_WIDTH * 1.06,
      size: 1.08,
      segments: 44,
      forkDepth: 0,
      foldPhase: phase(),
      keys: [
        { at: [-0.03, -0.012, 0.015], twist: 0, gather: 1 },
        { at: [-0.16, -0.02, 0.075], twist: 0.05, gather: 0.66 },
        { at: [-0.36, 0.015, 0.17], twist: 0.16, gather: 0.2 },
        { at: [-0.57, 0.01, 0.13], twist: 0.22, gather: 0 },
        { at: [-0.68, 0.045, 0.02], twist: 0.2, gather: 0 },
        { at: [-0.58, 0.11, -0.07], twist: 0.05, gather: 0.05 },
        { at: [-0.34, 0.105, -0.05], twist: 0, gather: 0.35 },
        { at: [-0.14, 0.085, -0.03], twist: 0, gather: 0.75 },
        { at: [-0.02, 0.03, -0.01], twist: 0, gather: 1 },
      ],
    },
    {
      reference: TOWARD_VIEWER,
      width: RIBBON_WIDTH * 1.06,
      size: 1.08,
      segments: 44,
      forkDepth: 0,
      foldPhase: phase(),
      keys: [
        { at: [0.03, -0.012, 0.015], twist: 0, gather: 1 },
        { at: [0.15, -0.04, 0.075], twist: -0.05, gather: 0.64 },
        { at: [0.34, -0.045, 0.18], twist: -0.16, gather: 0.16 },
        { at: [0.54, -0.085, 0.155], twist: -0.2, gather: 0 },
        { at: [0.65, -0.065, 0.035], twist: -0.2, gather: 0 },
        { at: [0.56, 0.02, -0.075], twist: -0.12, gather: 0.05 },
        { at: [0.32, 0.075, -0.06], twist: 0, gather: 0.35 },
        { at: [0.13, 0.07, -0.03], twist: 0, gather: 0.75 },
        { at: [0.02, 0.03, -0.01], twist: 0, gather: 1 },
      ],
    },
    {
      reference: LEVEL,
      width: RIBBON_WIDTH * 0.94,
      size: 1,
      segments: 54,
      forkDepth: 0.12,
      foldPhase: phase(),
      keys: [
        { at: [-0.015, -0.01, 0.0], twist: 0.1, gather: 1 },
        { at: [-0.07, -0.14, 0.05], twist: 0.25, gather: 0.7 },
        { at: [-0.16, -0.34, 0.15], twist: 0.6, gather: 0.2 },
        { at: [-0.22, -0.56, 0.22], twist: 0.15, gather: 0 },
        { at: [-0.19, -0.78, 0.25], twist: -0.55, gather: 0 },
        { at: [-0.24, -0.99, 0.3], twist: -0.1, gather: 0 },
        { at: [-0.33, -1.17, 0.27], twist: 0.7, gather: 0 },
      ],
    },
    {
      reference: LEVEL,
      width: RIBBON_WIDTH * 0.94,
      size: 1,
      segments: 50,
      forkDepth: 0.12,
      foldPhase: phase(),
      keys: [
        { at: [0.015, -0.01, 0.0], twist: 0, gather: 1 },
        { at: [0.07, -0.13, 0.06], twist: -0.2, gather: 0.7 },
        { at: [0.13, -0.3, 0.17], twist: -0.5, gather: 0.2 },
        { at: [0.13, -0.5, 0.25], twist: 0.1, gather: 0 },
        { at: [0.2, -0.7, 0.24], twist: 0.6, gather: 0 },
        { at: [0.27, -0.9, 0.28], twist: 0.15, gather: 0 },
      ],
    },
  ]
}

export function buildRibbon(random: Random): SolidPart[] {
  const bands = Array.from({ length: 4 }, (_, index) => bindingBand(index, random))
  const bow = bowPaths(random).map(ribbonStrip)
  return [...bands, ...bow, knotBand(random)].map((geometry) => satinPart(geometry, random))
}
