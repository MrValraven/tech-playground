import { CLOTH_POINTS, CLOTH_SPACING } from './clothGrid'

const POINT_COUNT = CLOTH_POINTS * CLOTH_POINTS
const LAYER_GAP = CLOTH_SPACING * 0.86
const SEARCH_RADIUS = LAYER_GAP * 1.4
const NEIGHBOUR_RING = 2
const CELL_BITS = 5
const CELL_MASK = (1 << CELL_BITS) - 1
const TABLE_SIZE = 1 << (CELL_BITS * 3)
const CELLS_PER_UNIT = 1 / SEARCH_RADIUS
const MAX_PAIRS = POINT_COUNT * 10
const LAYER_FRICTION = 0.12

const gridRows = Int16Array.from({ length: POINT_COUNT }, (_, point) => Math.floor(point / CLOTH_POINTS))
const gridColumns = Int16Array.from({ length: POINT_COUNT }, (_, point) => point % CLOTH_POINTS)

export interface SelfContacts {
  findPairs: (positions: Float32Array) => void
  separate: (positions: Float32Array, previous: Float32Array) => void
}

function areNeighbours(first: number, second: number) {
  const rowGap = gridRows[first] - gridRows[second]
  const columnGap = gridColumns[first] - gridColumns[second]
  return (
    rowGap <= NEIGHBOUR_RING && rowGap >= -NEIGHBOUR_RING && columnGap <= NEIGHBOUR_RING && columnGap >= -NEIGHBOUR_RING
  )
}

export function createSelfContacts(): SelfContacts {
  const cellStarts = new Int32Array(TABLE_SIZE + 1)
  const cellEntries = new Int32Array(POINT_COUNT)
  const pointSlots = new Int32Array(POINT_COUNT)
  const sortedPositions = new Float32Array(POINT_COUNT * 3)
  const pairs = new Int32Array(MAX_PAIRS * 2)
  let pairCount = 0

  const sortIntoCells = (positions: Float32Array) => {
    cellStarts.fill(0)
    for (let point = 0; point < POINT_COUNT; point++) {
      const offset = point * 3
      const slot =
        (Math.floor(positions[offset] * CELLS_PER_UNIT) & CELL_MASK) |
        ((Math.floor(positions[offset + 1] * CELLS_PER_UNIT) & CELL_MASK) << CELL_BITS) |
        ((Math.floor(positions[offset + 2] * CELLS_PER_UNIT) & CELL_MASK) << (CELL_BITS * 2))
      pointSlots[point] = slot
      cellStarts[slot]++
    }
    let filled = 0
    for (let slot = 0; slot < TABLE_SIZE; slot++) {
      filled += cellStarts[slot]
      cellStarts[slot] = filled
    }
    cellStarts[TABLE_SIZE] = filled
    for (let point = POINT_COUNT - 1; point >= 0; point--) {
      const entry = --cellStarts[pointSlots[point]]
      const offset = point * 3
      cellEntries[entry] = point
      sortedPositions[entry * 3] = positions[offset]
      sortedPositions[entry * 3 + 1] = positions[offset + 1]
      sortedPositions[entry * 3 + 2] = positions[offset + 2]
    }
  }

  const collectFromEntries = (entry: number, start: number, end: number) => {
    const point = cellEntries[entry]
    const x = sortedPositions[entry * 3]
    const y = sortedPositions[entry * 3 + 1]
    const z = sortedPositions[entry * 3 + 2]
    for (let candidate = start; candidate < end; candidate++) {
      const gapX = sortedPositions[candidate * 3] - x
      const gapY = sortedPositions[candidate * 3 + 1] - y
      const gapZ = sortedPositions[candidate * 3 + 2] - z
      if (gapX * gapX + gapY * gapY + gapZ * gapZ > SEARCH_RADIUS * SEARCH_RADIUS) continue
      const other = cellEntries[candidate]
      if (pairCount >= MAX_PAIRS || areNeighbours(point, other)) continue
      pairs[pairCount * 2] = point * 3
      pairs[pairCount * 2 + 1] = other * 3
      pairCount++
    }
  }

  const collectFromCellRow = (entry: number, cellX: number, cellY: number, cellZ: number) => {
    const rowSlot = ((cellY & CELL_MASK) << CELL_BITS) | ((cellZ & CELL_MASK) << (CELL_BITS * 2))
    if (cellX > 0 && cellX < CELL_MASK) {
      collectFromEntries(entry, cellStarts[rowSlot + cellX - 1], cellStarts[rowSlot + cellX + 2])
      return
    }
    for (let step = -1; step <= 1; step++) {
      const slot = rowSlot + ((cellX + step) & CELL_MASK)
      collectFromEntries(entry, cellStarts[slot], cellStarts[slot + 1])
    }
  }

  const findPairs = (positions: Float32Array) => {
    sortIntoCells(positions)
    pairCount = 0
    for (let entry = 0; entry < POINT_COUNT; entry++) {
      const slot = pointSlots[cellEntries[entry]]
      const cellX = slot & CELL_MASK
      const cellY = (slot >> CELL_BITS) & CELL_MASK
      const cellZ = slot >> (CELL_BITS * 2)
      const eastSlot = slot - cellX + ((cellX + 1) & CELL_MASK)
      collectFromEntries(entry, entry + 1, cellStarts[slot + 1])
      collectFromEntries(entry, cellStarts[eastSlot], cellStarts[eastSlot + 1])
      collectFromCellRow(entry, cellX, cellY + 1, cellZ)
      collectFromCellRow(entry, cellX, cellY - 1, cellZ + 1)
      collectFromCellRow(entry, cellX, cellY, cellZ + 1)
      collectFromCellRow(entry, cellX, cellY + 1, cellZ + 1)
    }
  }

  const separate = (positions: Float32Array, previous: Float32Array) => {
    const gapSquared = LAYER_GAP * LAYER_GAP
    for (let pair = 0; pair < pairCount; pair++) {
      const first = pairs[pair * 2]
      const second = pairs[pair * 2 + 1]
      const gapX = positions[second] - positions[first]
      const gapY = positions[second + 1] - positions[first + 1]
      const gapZ = positions[second + 2] - positions[first + 2]
      const distanceSquared = gapX * gapX + gapY * gapY + gapZ * gapZ
      if (distanceSquared >= gapSquared || distanceSquared < 1e-12) continue
      const distance = Math.sqrt(distanceSquared)
      const push = ((LAYER_GAP - distance) * 0.25) / distance
      const slideX = positions[second] - previous[second] - positions[first] + previous[first]
      const slideY = positions[second + 1] - previous[second + 1] - positions[first + 1] + previous[first + 1]
      const slideZ = positions[second + 2] - previous[second + 2] - positions[first + 2] + previous[first + 2]
      const moveX = gapX * push - slideX * LAYER_FRICTION
      const moveY = gapY * push - slideY * LAYER_FRICTION
      const moveZ = gapZ * push - slideZ * LAYER_FRICTION
      positions[first] -= moveX
      positions[first + 1] -= moveY
      positions[first + 2] -= moveZ
      positions[second] += moveX
      positions[second + 1] += moveY
      positions[second + 2] += moveZ
    }
  }

  return { findPairs, separate }
}
