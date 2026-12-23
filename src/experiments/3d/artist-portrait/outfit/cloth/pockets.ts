import type { ClothSampler } from '../../../../../components/portrait/cloth/clothSampler'
import { createGarmentBuilder, moveAlong, normalise } from '../../../../../components/portrait/cloth/garmentBuilder'
import type { GarmentBuilder } from '../../../../../components/portrait/cloth/garmentBuilder'
import { mix, smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../../components/portrait/sculpt/fieldMath'
import { cross } from '../../../../../components/portrait/sculpt/vectors'
import { POCKET, POCKET_PLACES } from './pocketPlaces'
import type { PocketPlace } from './pocketPlaces'

const CORNER_RADIUS = 0.16
const COLUMNS = 22
const ROWS = 26

function pocketSpot(place: PocketPlace, columnShare: number, rowShare: number) {
  const down = rowShare * POCKET.height
  const intoCorner = Math.max(down - (POCKET.height - CORNER_RADIUS), 0)
  const shrink = CORNER_RADIUS - Math.sqrt(Math.max(CORNER_RADIUS ** 2 - intoCorner ** 2, 0))
  const local = mix(shrink, POCKET.width - shrink, columnShare)
  return { local, down, across: place.across + local, along: place.along + down }
}

export function sewPockets(sample: ClothSampler, loosenessAt: (particle: number) => number) {
  const builder = createGarmentBuilder()
  for (const place of POCKET_PLACES) sewPocket(builder, sample, place, loosenessAt)
  return builder.finish()
}

function sewPocket(builder: GarmentBuilder, sample: ClothSampler, place: PocketPlace, loosenessAt: (particle: number) => number) {
  const spots: { point: Point; base: Point; normal: Point; pattern: [number, number]; looseness: number }[][] = []
  for (let row = 0; row <= ROWS; row++) {
    spots.push([])
    for (let column = 0; column <= COLUMNS; column++) {
      const { local, down, across, along } = pocketSpot(place, column / COLUMNS, row / ROWS)
      const { point, normal, particle } = sample(across, along)
      const edge = Math.min(local, POCKET.width - local, POCKET.height - down)
      const belly = smoothstep(0, 0.22, edge) * place.puff * (0.55 + 0.45 * (1 - row / ROWS))
      spots[row].push({
        point: moveAlong(point, normal, 0.034 + 0.012 * smoothstep(0, 0.03, edge) + belly),
        base: moveAlong(point, normal, 0.012),
        normal,
        pattern: [local, down],
        looseness: loosenessAt(particle),
      })
    }
  }
  const face = spots.map((line, row) =>
    line.map((spot, column) => {
      const before = line[Math.max(column - 1, 0)].point
      const after = line[Math.min(column + 1, COLUMNS)].point
      const above = spots[Math.max(row - 1, 0)][column].point
      const below = spots[Math.min(row + 1, ROWS)][column].point
      const normal = normalise(
        cross([below[0] - above[0], below[1] - above[1], below[2] - above[2]], [after[0] - before[0], after[1] - before[1], after[2] - before[2]]),
      )
      return builder.addVertex({ ...spot, normal, panel: POCKET.panel, openness: 0.95 })
    }),
  )
  builder.addGrid(face)

  const rim: [row: number, column: number][] = []
  for (let row = 0; row <= ROWS; row++) rim.push([row, 0])
  for (let column = 1; column <= COLUMNS; column++) rim.push([ROWS, column])
  for (let row = ROWS - 1; row >= 0; row--) rim.push([row, COLUMNS])
  for (let column = COLUMNS - 1; column >= 0; column--) rim.push([0, column])
  const wall = rim.map(([row, column], index) => {
    const spot = spots[row][column]
    const [beforeRow, beforeColumn] = rim[Math.max(index - 1, 0)]
    const [afterRow, afterColumn] = rim[Math.min(index + 1, rim.length - 1)]
    const before = spots[beforeRow][beforeColumn].point
    const after = spots[afterRow][afterColumn].point
    const outward = normalise(cross([after[0] - before[0], after[1] - before[1], after[2] - before[2]], spot.normal))
    const shared = { pattern: spot.pattern, looseness: spot.looseness, panel: POCKET.panel }
    return [
      builder.addVertex({ ...shared, point: spot.point, normal: normalise(moveAlong(spot.normal, outward, 1)), openness: 0.9 }),
      builder.addVertex({ ...shared, point: moveAlong(spot.base, outward, 0.006), normal: outward, openness: 0.45 }),
    ]
  })
  builder.addGrid(wall, true)
}
