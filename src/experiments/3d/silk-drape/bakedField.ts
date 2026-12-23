import type { DistanceFunction } from './formFields'

const CELL = 0.025
const HALF_WIDTH = 1
const COLUMNS = 81
const ROWS = 113
const OUTSIDE_MARGIN = 0.05

export interface BakedField {
  sampleWithNormal: (x: number, y: number, z: number, normal: Float32Array) => number
}

const BLOCK = 4
const EXACT_BAND = 0.2
const FAR_SAFETY = 0.1

function fillValues(values: Float32Array, distanceAt: DistanceFunction) {
  for (let row = 0; row < ROWS; row += BLOCK) {
    for (let depth = 0; depth < COLUMNS; depth += BLOCK) {
      for (let column = 0; column < COLUMNS; column += BLOCK) {
        const centreX = (column + BLOCK / 2) * CELL - HALF_WIDTH
        const centreY = (row + BLOCK / 2) * CELL
        const centreZ = (depth + BLOCK / 2) * CELL - HALF_WIDTH
        const centreDistance = distanceAt(centreX, centreY, centreZ)
        const isNearSurface = Math.abs(centreDistance) < EXACT_BAND
        for (let innerRow = row; innerRow < Math.min(row + BLOCK, ROWS); innerRow++) {
          for (let innerDepth = depth; innerDepth < Math.min(depth + BLOCK, COLUMNS); innerDepth++) {
            for (let innerColumn = column; innerColumn < Math.min(column + BLOCK, COLUMNS); innerColumn++) {
              const index = (innerRow * COLUMNS + innerDepth) * COLUMNS + innerColumn
              values[index] = isNearSurface
                ? distanceAt(innerColumn * CELL - HALF_WIDTH, innerRow * CELL, innerDepth * CELL - HALF_WIDTH)
                : centreDistance - Math.sign(centreDistance) * FAR_SAFETY
            }
          }
        }
      }
    }
  }
}

export function bakeField(distanceAt: DistanceFunction): BakedField {
  const values = new Float32Array(COLUMNS * COLUMNS * ROWS)
  fillValues(values, distanceAt)

  const depthStep = COLUMNS
  const rowStep = COLUMNS * COLUMNS

  const sampleWithNormal = (x: number, y: number, z: number, normal: Float32Array) => {
    const outsideX = Math.abs(x) - HALF_WIDTH + CELL
    const outsideZ = Math.abs(z) - HALF_WIDTH + CELL
    const outsideY = y - (ROWS - 2) * CELL
    const outside = Math.max(outsideX, outsideY, outsideZ)
    if (outside >= 0) return outside + OUTSIDE_MARGIN
    const gridX = (x + HALF_WIDTH) / CELL
    const gridY = Math.max(y / CELL, 0)
    const gridZ = (z + HALF_WIDTH) / CELL
    const column = Math.floor(gridX)
    const row = Math.floor(gridY)
    const depth = Math.floor(gridZ)
    const shareX = gridX - column
    const shareY = gridY - row
    const shareZ = gridZ - depth
    const corner = row * rowStep + depth * depthStep + column
    const corner000 = values[corner]
    const corner100 = values[corner + 1]
    const corner001 = values[corner + depthStep]
    const corner101 = values[corner + depthStep + 1]
    const corner010 = values[corner + rowStep]
    const corner110 = values[corner + rowStep + 1]
    const corner011 = values[corner + rowStep + depthStep]
    const corner111 = values[corner + rowStep + depthStep + 1]
    const lowNear = corner000 + (corner100 - corner000) * shareX
    const lowFar = corner001 + (corner101 - corner001) * shareX
    const highNear = corner010 + (corner110 - corner010) * shareX
    const highFar = corner011 + (corner111 - corner011) * shareX
    const low = lowNear + (lowFar - lowNear) * shareZ
    const high = highNear + (highFar - highNear) * shareZ
    const slopeNear = corner100 - corner000 + (corner110 - corner010 - corner100 + corner000) * shareY
    const slopeFar = corner101 - corner001 + (corner111 - corner011 - corner101 + corner001) * shareY
    const slopeX = slopeNear + (slopeFar - slopeNear) * shareZ
    const slopeY = high - low
    const slopeZ = (lowFar - lowNear) * (1 - shareY) + (highFar - highNear) * shareY
    const length = Math.sqrt(slopeX * slopeX + slopeY * slopeY + slopeZ * slopeZ) + 1e-9
    normal[0] = slopeX / length
    normal[1] = slopeY / length
    normal[2] = slopeZ / length
    return low + slopeY * shareY
  }

  return { sampleWithNormal }
}
