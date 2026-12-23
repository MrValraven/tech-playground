import type { LinkSet } from './clothLinks'

const CELL_BITS = 5
const CELL_MASK = (1 << CELL_BITS) - 1
const TABLE_SIZE = 1 << (CELL_BITS * 3)
const PUSH_SHARE = 0.4
const PAIRS_PER_POINT = 12
const NEIGHBOURS_PER_POINT = 20

const FORWARD_CELLS = [
  [1, 0, 0],
  [-1, 1, 0],
  [0, 1, 0],
  [1, 1, 0],
  [-1, -1, 1],
  [0, -1, 1],
  [1, -1, 1],
  [-1, 0, 1],
  [0, 0, 1],
  [1, 0, 1],
  [-1, 1, 1],
  [0, 1, 1],
  [1, 1, 1],
] as const

function listNeighbours(pointCount: number, linkSets: readonly LinkSet[]) {
  const neighbours = new Int32Array(pointCount * NEIGHBOURS_PER_POINT).fill(-1)
  const counts = new Uint8Array(pointCount)
  const note = (point: number, other: number) => {
    if (counts[point] < NEIGHBOURS_PER_POINT) neighbours[point * NEIGHBOURS_PER_POINT + counts[point]++] = other
  }
  for (const { firsts, seconds } of linkSets) {
    for (let link = 0; link < firsts.length; link++) {
      note(firsts[link] / 3, seconds[link] / 3)
      note(seconds[link] / 3, firsts[link] / 3)
    }
  }
  return { neighbours, counts }
}

export function createLayerSpacing(pointCount: number, gap: number, linkSets: readonly LinkSet[]) {
  const searchRadius = gap * 1.5
  const cellsPerUnit = 1 / searchRadius
  const { neighbours, counts } = listNeighbours(pointCount, linkSets)
  const cellStarts = new Int32Array(TABLE_SIZE + 1)
  const cellEntries = new Int32Array(pointCount)
  const sortedPositions = new Float32Array(pointCount * 3)
  const pointSlots = new Int32Array(pointCount)
  const pairs = new Int32Array(pointCount * PAIRS_PER_POINT * 2)
  let pairCount = 0

  const areLinked = (point: number, other: number) => {
    const start = point * NEIGHBOURS_PER_POINT
    for (let index = start; index < start + counts[point]; index++) if (neighbours[index] === other) return true
    return false
  }

  const slotOf = (cellX: number, cellY: number, cellZ: number) =>
    (cellX & CELL_MASK) | ((cellY & CELL_MASK) << CELL_BITS) | ((cellZ & CELL_MASK) << (CELL_BITS * 2))

  const collectFromCell = (entry: number, start: number, end: number) => {
    const x = sortedPositions[entry * 3]
    const y = sortedPositions[entry * 3 + 1]
    const z = sortedPositions[entry * 3 + 2]
    for (let candidate = start; candidate < end; candidate++) {
      const gapX = sortedPositions[candidate * 3] - x
      if (gapX > searchRadius || gapX < -searchRadius) continue
      const gapY = sortedPositions[candidate * 3 + 1] - y
      const gapZ = sortedPositions[candidate * 3 + 2] - z
      if (gapX * gapX + gapY * gapY + gapZ * gapZ > searchRadius * searchRadius) continue
      if (pairCount * 2 >= pairs.length || areLinked(cellEntries[entry], cellEntries[candidate])) continue
      pairs[pairCount * 2] = cellEntries[entry] * 3
      pairs[pairCount * 2 + 1] = cellEntries[candidate] * 3
      pairCount++
    }
  }

  const findPairs = (positions: Float32Array) => {
    cellStarts.fill(0)
    for (let point = 0; point < pointCount; point++) {
      const slot = slotOf(
        Math.floor(positions[point * 3] * cellsPerUnit),
        Math.floor(positions[point * 3 + 1] * cellsPerUnit),
        Math.floor(positions[point * 3 + 2] * cellsPerUnit),
      )
      pointSlots[point] = slot
      cellStarts[slot]++
    }
    let filled = 0
    for (let slot = 0; slot < TABLE_SIZE; slot++) {
      filled += cellStarts[slot]
      cellStarts[slot] = filled
    }
    cellStarts[TABLE_SIZE] = filled
    for (let point = pointCount - 1; point >= 0; point--) cellEntries[--cellStarts[pointSlots[point]]] = point
    for (let entry = 0; entry < pointCount; entry++) {
      const point = cellEntries[entry] * 3
      sortedPositions[entry * 3] = positions[point]
      sortedPositions[entry * 3 + 1] = positions[point + 1]
      sortedPositions[entry * 3 + 2] = positions[point + 2]
    }
    pairCount = 0
    for (let entry = 0; entry < pointCount; entry++) {
      const slot = pointSlots[cellEntries[entry]]
      const cellX = slot & CELL_MASK
      const cellY = (slot >> CELL_BITS) & CELL_MASK
      const cellZ = slot >> (CELL_BITS * 2)
      collectFromCell(entry, entry + 1, cellStarts[slot + 1])
      for (const [stepX, stepY, stepZ] of FORWARD_CELLS) {
        const nearSlot = slotOf(cellX + stepX, cellY + stepY, cellZ + stepZ)
        collectFromCell(entry, cellStarts[nearSlot], cellStarts[nearSlot + 1])
      }
    }
  }

  const separate = (positions: Float32Array) => {
    const gapSquared = gap * gap
    for (let pair = 0; pair < pairCount; pair++) {
      const first = pairs[pair * 2]
      const second = pairs[pair * 2 + 1]
      const gapX = positions[second] - positions[first]
      const gapY = positions[second + 1] - positions[first + 1]
      const gapZ = positions[second + 2] - positions[first + 2]
      const distanceSquared = gapX * gapX + gapY * gapY + gapZ * gapZ
      if (distanceSquared >= gapSquared || distanceSquared < 1e-10) continue
      const distance = Math.sqrt(distanceSquared)
      const push = ((gap - distance) * PUSH_SHARE) / distance
      positions[first] -= gapX * push
      positions[first + 1] -= gapY * push
      positions[first + 2] -= gapZ * push
      positions[second] += gapX * push
      positions[second + 1] += gapY * push
      positions[second + 2] += gapZ * push
    }
  }

  return { findPairs, separate }
}
