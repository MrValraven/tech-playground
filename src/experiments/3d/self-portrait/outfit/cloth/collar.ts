import type { CollisionBody } from '../../../../../components/portrait/cloth/bodyCollision'
import { refineCloth } from '../../../../../components/portrait/cloth/clothMesh'
import type { ClothMesh } from '../../../../../components/portrait/cloth/clothMesh'
import { createRelaxation } from '../../../../../components/portrait/cloth/clothRelaxation'
import { computeNormals } from '../../../../../components/portrait/cloth/shell'
import { smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../../components/portrait/sculpt/fieldMath'
import { add, cross, dot, mixPoints, normalised, scaled, subtract } from '../../../../../components/portrait/sculpt/vectors'
import { clothShieldClearance, shieldWithCloth } from './clothShield'
import { COLLAR, collarWidth, standHeight } from './collarShape'
import { createLoopReader, startLoopAt, traceEdgeLoops } from './edgeLoops'
import { SHIRT_PANELS } from './shirtPattern'

const TIP_COLUMN = 11
const SIDE_COLUMNS = 40
const STAND_ROWS = 4
const FOLD_ROWS = 4
const LEAF_ROWS = 13
const ROW_COUNT = STAND_ROWS + FOLD_ROWS + LEAF_ROWS
const FOLD_RADIUS = 0.02
const LEAF_STRIDE = 0.025
const LEAF_SAMPLES = 36
const LEAF_SMOOTHING_ROUNDS = 40
const STAND_SMOOTHING_ROUNDS = 30
const UP: Point = [0, 1, 0]

function columnPlace(column: number) {
  const mirror = Math.sign(column)
  const reach = Math.abs(column)
  const straight = SIDE_COLUMNS - TIP_COLUMN
  const along = reach <= straight
    ? (reach / straight) * COLLAR.tipAt
    : COLLAR.tipAt + ((reach - straight) / TIP_COLUMN) * (COLLAR.halfLength - COLLAR.tipAt) * 0.97
  return along * mirror
}

function createSurface(shield: CollisionBody) {
  const slope = new Float32Array(3)
  return (point: Point) => {
    const distance = shield.sample(point[0], point[1], point[2], slope)
    return { distance, outward: [slope[0], slope[1], slope[2]] as Point }
  }
}

function smoothAlongSeam(leaves: Point[][], rounds: number, settleSteps: number) {
  for (let round = 0; round < rounds; round++) {
    const before = leaves.map(leaf => leaf.slice())
    for (let column = 1; column < leaves.length - 1; column++) {
      for (let step = 1; step < leaves[column].length; step++) {
        leaves[column][step] = mixPoints(before[column][step], mixPoints(before[column - 1][step], before[column + 1][step], 0.5), 0.5 * smoothstep(0, settleSteps, step))
      }
    }
  }
}

export interface NecklinePlan {
  shirt: ClothMesh
  nape: number
  opening: number
  body: CollisionBody
}

export function drapeCollar({ shirt, nape, opening, body }: NecklinePlan) {
  const normals = computeNormals(shirt.positions, shirt.quads)
  const openLoop = traceEdgeLoops(shirt).find(loop => loop.includes(nape))
  if (!openLoop) throw new Error('The shirt has no open neckline, so the collar cannot be sewn on.')
  let loop = startLoopAt(openLoop, nape)
  if (shirt.positions[loop[loop.length >> 2] * 3] < 0) loop = [loop[0], ...loop.slice(1).reverse()]
  const seam = createLoopReader(loop, { positions: shirt.positions, normals })
  const openingShare = seam.distanceTo(loop.indexOf(opening))
  const seamAt = (along: number) => {
    const share = Math.abs(along) / COLLAR.halfLength
    return seam.at(along >= 0 ? share * openingShare * COLLAR.seamShare : -share * (seam.total - openingShare) * COLLAR.seamShare)
  }
  const shield = shieldWithCloth(shirt, body)
  const surfaceAt = createSurface(shield)
  const bareAt = createSurface(body)

  const pushedOut = (point: Point, clearance: number) => {
    const { distance, outward } = surfaceAt(point)
    return distance < clearance ? add(point, scaled(outward, clearance - distance)) : point
  }

  const columns = Array.from({ length: SIDE_COLUMNS * 2 + 1 }, (_, index) => {
    const along = columnPlace(index - SIDE_COLUMNS)
    const { point: seamPoint, normal } = seamAt(along)
    const isAtNape = 1 - smoothstep(0.1, 0.5, Math.abs(along))
    const tangent = normalised(mixPoints(subtract(seamAt(Math.min(along + 0.14, COLLAR.halfLength)).point, seamAt(Math.max(along - 0.14, -COLLAR.halfLength)).point), [1, 0, 0], isAtNape))
    const inward = normalised(cross(tangent, normalised(normal)))
    const stand = standHeight(along)
    const isStanding = smoothstep(COLLAR.rollHeight, COLLAR.standHeight, stand)
    const heading = normalised(mixPoints(inward, UP, 0.85 * isStanding))
    const radius = FOLD_RADIUS + 0.016 * isStanding
    const foldLength = Math.PI * radius
    const path: Point[] = [seamPoint]
    const reaches = [-stand - foldLength]
    for (let row = 1; row <= STAND_ROWS; row++) {
      let next = add(path[row - 1], scaled(heading, stand / STAND_ROWS))
      const { distance, outward } = bareAt(next)
      if (distance < 0.06) next = add(next, scaled(outward, 0.06 - distance))
      path.push(next)
      reaches.push(-foldLength - stand * (1 - row / STAND_ROWS))
    }
    const top = path[STAND_ROWS]
    const lift = normalised(mixPoints(heading, subtract(top, path[STAND_ROWS - 1]), 0.5 * isStanding))
    const away = bareAt(top).outward
    const over = normalised(subtract(away, scaled(lift, dot(away, lift))))
    for (let row = 1; row <= FOLD_ROWS; row++) {
      const turn = (row / FOLD_ROWS) * Math.PI
      path.push(add(top, add(scaled(lift, Math.sin(turn) * radius), scaled(over, (1 - Math.cos(turn)) * radius))))
      reaches.push(foldLength * (row / FOLD_ROWS - 1))
    }
    const sideways = Math.min(Math.abs(along) / 0.9, 1) * (Math.PI / 2)
    const spread = normalised([Math.sin(sideways) * Math.sign(along), -0.5, -Math.cos(sideways) + 0.1 * smoothstep(0.9, 1.8, Math.abs(along))])
    const leaf: Point[] = [path[path.length - 1]]
    let direction = scaled(lift, -1)
    for (let step = 1; step <= LEAF_SAMPLES; step++) {
      const place = leaf[step - 1]
      const clearance = clothShieldClearance(step * LEAF_STRIDE, stand)
      const { distance, outward } = surfaceAt(place)
      const attraction = distance > clearance + 0.02 ? 0.12 : 0
      direction = normalised(add(direction, add(scaled(spread, 0.1), scaled(outward, -attraction))))
      const next = pushedOut(add(place, scaled(direction, LEAF_STRIDE)), clearance)
      direction = normalised(subtract(next, place))
      leaf.push(add(place, scaled(direction, LEAF_STRIDE)))
    }
    return { along, stand, path, reaches, leaf }
  })

  smoothAlongSeam(columns.map(({ path }) => path), STAND_SMOOTHING_ROUNDS, STAND_ROWS)
  smoothAlongSeam(columns.map(({ leaf }) => leaf), LEAF_SMOOTHING_ROUNDS, 6)
  for (const { along, stand, path, reaches, leaf } of columns) {
    const width = collarWidth(along)
    const settled = leaf.map((place, step) => (step === 0 ? place : pushedOut(place, clothShieldClearance(step * LEAF_STRIDE, stand))))
    for (let row = 1; row <= LEAF_ROWS; row++) {
      const reach = (row / LEAF_ROWS) * width
      const step = Math.min(Math.floor(reach / LEAF_STRIDE), LEAF_SAMPLES - 1)
      path.push(mixPoints(settled[step], settled[step + 1], reach / LEAF_STRIDE - step))
      reaches.push(reach)
    }
  }

  const columnCount = columns.length
  const pointCount = columnCount * (ROW_COUNT + 1)
  const quads: number[] = []
  for (let column = 0; column < columnCount - 1; column++) {
    for (let row = 0; row < ROW_COUNT; row++) {
      const start = column * (ROW_COUNT + 1) + row
      quads.push(start, start + ROW_COUNT + 1, start + ROW_COUNT + 2, start + 1)
    }
  }
  const positions = Float32Array.from(columns.flatMap(({ path }) => path.flat()))
  let mesh: ClothMesh = {
    positions,
    quads: Int32Array.from(quads),
    sheetQuads: Int32Array.from(quads),
    sheetParticles: Int32Array.from({ length: pointCount }, (_, point) => point),
    sheetPatterns: Float32Array.from(columns.flatMap(({ along, reaches }) => reaches.flatMap(reach => [along, reach]))),
    sheetRests: positions.slice(),
    quadPanels: new Uint8Array(quads.length / 4).fill(SHIRT_PANELS.collar),
  }
  const order = new Float32Array(pointCount)
  const holds = new Float32Array(pointCount)
  const clearances = new Float32Array(pointCount)
  columns.forEach(({ stand, reaches }, column) => {
    reaches.forEach((reach, row) => {
      const point = column * (ROW_COUNT + 1) + row
      order[point] = row / 4
      holds[point] = row <= STAND_ROWS + FOLD_ROWS ? 1 : 0.35 * smoothstep(0.3, 0, reach)
      clearances[point] = row <= STAND_ROWS + FOLD_ROWS ? 0 : clothShieldClearance(reach, stand)
    })
  })
  createRelaxation({
    mesh,
    body: shield,
    order,
    clearances,
    holds,
    gravity: 9,
    friction: 0.4,
    drag: 5,
    layerGap: 0,
    pairRefreshSteps: 1000,
    softness: { shear: 2e-5, bendAt: () => 6e-5 },
    growthAt: () => 1,
  }).advance(90)
  mesh = refineCloth(mesh)
  return mesh
}
