import { clamp } from '../sculpt/fieldMath'
import type { DistanceField, Point } from '../sculpt/fieldMath'

export interface Slope {
  x: number
  y: number
  z: number
}

export interface RestField {
  distanceAt: (x: number, y: number, z: number) => number
  slopeAt: (x: number, y: number, z: number, target: Slope) => number
}

export interface HairGrid {
  low: Point
  cell: number
  columns: number
  rows: number
  depths: number
}

export function createRestField(figureDistance: DistanceField, { low, cell, columns, rows, depths }: HairGrid): RestField {
  const [lowX, lowY, lowZ] = low
  const layer = columns * rows
  const values = new Float32Array(layer * depths).fill(NaN)

  const nodeValue = (column: number, row: number, depth: number) => {
    const index = depth * layer + row * columns + column
    const known = values[index]
    if (known === known) return known
    const measured = figureDistance(lowX + column * cell, lowY + row * cell, lowZ + depth * cell)
    values[index] = measured
    return measured
  }

  const slopeAt = (x: number, y: number, z: number, target: Slope) => {
    const across = clamp((x - lowX) / cell, 0, columns - 1.001)
    const upward = clamp((y - lowY) / cell, 0, rows - 1.001)
    const inward = clamp((z - lowZ) / cell, 0, depths - 1.001)
    const column = Math.floor(across)
    const row = Math.floor(upward)
    const depth = Math.floor(inward)
    const shareX = across - column
    const shareY = upward - row
    const shareZ = inward - depth
    const corner000 = nodeValue(column, row, depth)
    const corner100 = nodeValue(column + 1, row, depth)
    const corner010 = nodeValue(column, row + 1, depth)
    const corner110 = nodeValue(column + 1, row + 1, depth)
    const corner001 = nodeValue(column, row, depth + 1)
    const corner101 = nodeValue(column + 1, row, depth + 1)
    const corner011 = nodeValue(column, row + 1, depth + 1)
    const corner111 = nodeValue(column + 1, row + 1, depth + 1)
    const low0 = corner000 + (corner100 - corner000) * shareX
    const low1 = corner010 + (corner110 - corner010) * shareX
    const high0 = corner001 + (corner101 - corner001) * shareX
    const high1 = corner011 + (corner111 - corner011) * shareX
    const near = low0 + (low1 - low0) * shareY
    const far = high0 + (high1 - high0) * shareY
    const slopeX =
      ((corner100 - corner000) * (1 - shareY) + (corner110 - corner010) * shareY) * (1 - shareZ) +
      ((corner101 - corner001) * (1 - shareY) + (corner111 - corner011) * shareY) * shareZ
    const slopeY = (low1 - low0) * (1 - shareZ) + (high1 - high0) * shareZ
    const slopeZ = far - near
    const length = Math.sqrt(slopeX * slopeX + slopeY * slopeY + slopeZ * slopeZ) || 1
    target.x = slopeX / length
    target.y = slopeY / length
    target.z = slopeZ / length
    return near + (far - near) * shareZ
  }

  const scratch: Slope = { x: 0, y: 0, z: 0 }
  return { slopeAt, distanceAt: (x, y, z) => slopeAt(x, y, z, scratch) }
}
