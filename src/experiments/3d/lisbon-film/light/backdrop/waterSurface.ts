import { BufferAttribute, BufferGeometry } from 'three'
import { RIVER } from '../../../alfama-tram/neighbourhood'
import { EDGE, shoreZ } from './townPlan'

const STRIP_COLUMN = 0.44
const STRIP_ROW = 0.4
const REACH = 1420

function spreadFrom(start: number, end: number, firstStep: number, growth: number) {
  const direction = Math.sign(end - start)
  const places: number[] = []
  let place = start
  let step = firstStep
  while ((end - place) * direction > step) {
    place += step * direction
    places.push(place)
    step *= growth
  }
  places.push(end)
  return places
}

const evenly = (from: number, to: number, step: number) => {
  const count = Math.round((to - from) / step)
  return Array.from({ length: count + 1 }, (_, index) => from + ((to - from) * index) / count)
}

export function createWaterSurface() {
  const columns = [...spreadFrom(-EDGE, -REACH, 0.6, 1.17).toReversed(), ...evenly(-EDGE, EDGE, STRIP_COLUMN), ...spreadFrom(EDGE, REACH, 0.6, 1.17)]
  const rows = [...spreadFrom(RIVER.from, -640, 1, 1.4).toReversed(), ...evenly(RIVER.from, RIVER.to, STRIP_ROW), ...spreadFrom(RIVER.to, REACH, 0.8, 1.42)]
  const positions: number[] = []
  const index: number[] = []
  for (const z of rows) for (const x of columns) positions.push(x, RIVER.level, z)
  for (let row = 0; row < rows.length - 1; row++) {
    for (let column = 0; column < columns.length - 1; column++) {
      const isBesideSet = columns[column] >= -EDGE && columns[column + 1] <= EDGE
      const isInsideSet = isBesideSet && rows[row + 1] <= RIVER.to
      const nearest = columns[column] < 0 ? columns[column] : columns[column + 1]
      const isUnderLand = rows[row + 1] < Math.min(shoreZ(nearest), RIVER.from) - 40
      if (isInsideSet || isUnderLand) continue
      const corner = row * columns.length + column
      const below = corner + columns.length
      index.push(corner, below, corner + 1, corner + 1, below, below + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setIndex(index)
  return geometry
}
