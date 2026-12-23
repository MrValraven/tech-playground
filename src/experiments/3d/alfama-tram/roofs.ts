import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three'
import type { District } from './district'
import { block, placeAt, wallWithOpenings, within } from './geometryKit'
import { pickFrom, randomBetween } from './random'

const PANTILE_COLORS = [
  '#bd6340',
  '#b05a3b',
  '#c97a52',
  '#a04e34',
  '#d39872',
  '#b96f50',
  '#94533e',
  '#c48c6c',
  '#b4785c',
] as const
const COLUMN_SPACING = 0.31
const TILE_STEP = 0.41
const RIDGE_STEP = 0.52
const OVERHANG = 0.42
const HIP_WIDTH_MARGIN = 0.6

interface RoofOptions {
  width: number
  depth: number
  base: number
  pitch?: number
  gableColor: string
  isHipped?: boolean
  isDistant?: boolean
  clearing?: { from: number; to: number; reach: number }
}

interface Slope {
  frame: Matrix4
  length: number
  halfWidthAt: (along: number) => number
  tile: 'pantile' | 'pantileFar'
  clearing?: RoofOptions['clearing']
}

export function roofRise(depth: number, pitch = 0.47) {
  return (depth / 2) * Math.tan(pitch)
}

function tileSlope({ pieces, random }: District, { frame, length, halfWidthAt, tile, clearing }: Slope) {
  const width = halfWidthAt(length) * 2
  const columns = Math.floor(width / COLUMN_SPACING)
  const spacing = width / columns
  const rows = Math.ceil(length / TILE_STEP)
  for (let column = 0; column < columns; column++) {
    const columnX = -width / 2 + (column + 0.5) * spacing
    const isColumnCleared = clearing && columnX > clearing.from && columnX < clearing.to
    for (let row = 0; row < rows; row++) {
      const along = length + 0.03 - row * TILE_STEP - 0.25
      if (isColumnCleared && along < clearing.reach) continue
      if (Math.abs(columnX) > halfWidthAt(along) + 0.05) continue
      const place = new Matrix4()
        .makeRotationX(0.055)
        .setPosition(
          columnX + randomBetween(random, -0.012, 0.012),
          0.1 + randomBetween(random, 0, 0.012),
          along + randomBetween(random, -0.018, 0.018)
        )
      pieces.place(tile, within(frame, place), pickFrom(random, PANTILE_COLORS))
    }
  }
}

function capRidge({ pieces, random }: District, frame: Matrix4, from: Vector3, to: Vector3, tile: Slope['tile']) {
  const length = from.distanceTo(to)
  const count = Math.ceil(length / RIDGE_STEP)
  const heading = to.clone().sub(from).normalize()
  const sideways = new Vector3(0, 1, 0).cross(heading).normalize()
  const upward = heading.clone().cross(sideways)
  for (let index = 0; index < count; index++) {
    const spot = from.clone().lerp(to, (index + 0.5) / count)
    const cap = new Matrix4().makeBasis(sideways, upward, heading).scale(new Vector3(1.35, 1.3, 1.2)).setPosition(spot)
    pieces.place(tile, within(frame, cap), pickFrom(random, PANTILE_COLORS))
  }
}

function slopeBasis(pitch: number, side: 1 | -1) {
  return new Matrix4().makeBasis(
    new Vector3(side, 0, 0),
    new Vector3(0, Math.cos(pitch), side * Math.sin(pitch)),
    new Vector3(0, -Math.sin(pitch), side * Math.cos(pitch))
  )
}

function facets(polygons: Vector3[][]) {
  const positions = polygons.flatMap(corners =>
    corners.slice(1, -1).flatMap((_, index) => [corners[0], corners[index + 1], corners[index + 2]].flatMap(({ x, y, z }) => [x, y, z]))
  )
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.computeVertexNormals()
  return geometry
}

function buildHippedRoof(district: District, frame: Matrix4, { width, depth, base, pitch = 0.47, isDistant }: RoofOptions) {
  const tile = isDistant ? 'pantileFar' : 'pantile'
  const rise = roofRise(depth, pitch)
  const halfRidge = (width - depth) / 2
  const length = (depth / 2 + OVERHANG) / Math.cos(pitch)
  const eave = base - OVERHANG * Math.tan(pitch) + 0.06
  const halfWidth = width / 2 + OVERHANG * 0.4
  const corner = (side: number, front: number) => new Vector3(side * halfWidth, eave, front > 0 ? OVERHANG : -depth - OVERHANG)
  const ridgeEnd = (side: number) => new Vector3(side * halfRidge, base + rise + 0.06, -depth / 2)
  const [left, right] = [ridgeEnd(-1), ridgeEnd(1)]
  district.parts.add(
    'roofBed',
    facets([
      [corner(-1, 1), corner(1, 1), right, left],
      [corner(1, -1), corner(-1, -1), left, right],
      [corner(1, 1), corner(1, -1), right],
      [corner(-1, -1), corner(-1, 1), left],
      [corner(-1, 1), corner(-1, -1), corner(1, -1), corner(1, 1)],
    ]),
    { frame }
  )
  const spreadAt = (along: number) => (along / length) * (halfWidth - halfRidge)
  for (const side of [1, -1] as const) {
    const longSlope = slopeBasis(pitch, side).setPosition(0, base + rise + 0.02, -depth / 2)
    tileSlope(district, { frame: within(frame, longSlope), length, tile, halfWidthAt: along => halfRidge + spreadAt(along) })
    const endPitch = Math.atan2(base + rise + 0.06 - eave, halfWidth - halfRidge)
    const endLength = Math.hypot(base + rise + 0.06 - eave, halfWidth - halfRidge)
    const endSlope = within(placeAt(side * halfRidge, base + rise + 0.02, -depth / 2, (side * Math.PI) / 2), slopeBasis(endPitch, 1))
    tileSlope(district, { frame: within(frame, endSlope), length: endLength, tile, halfWidthAt: along => (along / endLength) * (depth / 2 + OVERHANG) })
    for (const front of [1, -1]) {
      const raised = (spot: Vector3) => spot.clone().add(new Vector3(0, 0.1, 0))
      capRidge(district, frame, raised(ridgeEnd(side)), raised(corner(side, front)), tile)
    }
  }
  if (halfRidge > 0.2) capRidge(district, frame, left.clone().setY(base + rise + 0.1), right.clone().setY(base + rise + 0.1), tile)
}

export function buildRoof(district: District, frame: Matrix4, options: RoofOptions) {
  const { parts } = district
  const { width, depth, base, pitch = 0.47, gableColor, isHipped, isDistant, clearing } = options
  if (isHipped && width > depth + HIP_WIDTH_MARGIN) {
    buildHippedRoof(district, frame, options)
    return
  }
  const rise = roofRise(depth, pitch)
  const halfDepth = depth / 2
  const slopeLength = (halfDepth + OVERHANG) / Math.cos(pitch)
  const gable = wallWithOpenings(
    [
      [-halfDepth, 0],
      [halfDepth, 0],
      [0, rise],
    ],
    [],
    width - 0.06
  )
  gable.translate(0, 0, (width - 0.06) / 2)
  gable.rotateY(Math.PI / 2)
  parts.add('plaster', gable, { frame: within(frame, new Matrix4().makeTranslation(0, base, -halfDepth)), color: gableColor })

  const tile = isDistant ? 'pantileFar' : 'pantile'
  for (const side of [1, -1] as const) {
    const slope = within(frame, slopeBasis(pitch, side).setPosition(0, base + rise + 0.02, -halfDepth))
    parts.add('roofBed', block(width, 0.1, slopeLength, 0, 0.05, slopeLength / 2), { frame: slope })
    tileSlope(district, { frame: slope, length: slopeLength, tile, halfWidthAt: () => width / 2, clearing: side === 1 ? clearing : undefined })
  }
  const ridgeHeight = base + rise + 0.1
  capRidge(district, frame, new Vector3(-width / 2, ridgeHeight, -halfDepth), new Vector3(width / 2, ridgeHeight, -halfDepth), tile)
}
