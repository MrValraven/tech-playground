import type { DistanceField, Point } from '../sculpt/fieldMath'

const SLOPE_STEP = 0.006

export interface ChestGrid {
  low: Point
  cell: number
  columns: number
  rows: number
  depths: number
}

const NAPE_TO_WAIST_GRID: ChestGrid = { low: [-0.08, -4.6, -1.4], cell: 0.04, columns: 48, rows: 90, depths: 74 }

export function createBodySurface(restingField: DistanceField, { low, cell, columns, rows, depths } = NAPE_TO_WAIST_GRID) {
  const [lowX, lowY, lowZ] = low
  const values = new Float32Array(columns * rows * depths).fill(NaN)
  const valueAt = (column: number, row: number, depth: number) => {
    const index = (depth * rows + row) * columns + column
    if (Number.isNaN(values[index])) {
      values[index] = restingField(lowX + column * cell, lowY + row * cell, lowZ + depth * cell)
    }
    return values[index]
  }

  function restingNormal(x: number, y: number, z: number): Point {
    const rightward = restingField(x + SLOPE_STEP, y - SLOPE_STEP, z - SLOPE_STEP)
    const forward = restingField(x - SLOPE_STEP, y - SLOPE_STEP, z + SLOPE_STEP)
    const upward = restingField(x - SLOPE_STEP, y + SLOPE_STEP, z - SLOPE_STEP)
    const diagonal = restingField(x + SLOPE_STEP, y + SLOPE_STEP, z + SLOPE_STEP)
    const slopeX = rightward - forward - upward + diagonal
    const slopeY = upward - rightward - forward + diagonal
    const slopeZ = forward - rightward - upward + diagonal
    const length = Math.hypot(slopeX, slopeY, slopeZ) || 1
    return [slopeX / length, slopeY / length, slopeZ / length]
  }

  function settleOnBody(point: Point, clearance: number): Point {
    let [x, y, z] = point
    for (let step = 0; step < 6; step++) {
      const gap = restingField(x, y, z) - clearance
      if (Math.abs(gap) < 0.0005) break
      const normal = restingNormal(x, y, z)
      x -= normal[0] * gap * 0.9
      y -= normal[1] * gap * 0.9
      z -= normal[2] * gap * 0.9
    }
    return [x, y, z]
  }

  function sampleInto(x: number, y: number, z: number, target: Float64Array) {
    const placeX = Math.min(Math.max((x - lowX) / cell, 0), columns - 1.001)
    const placeY = Math.min(Math.max((y - lowY) / cell, 0), rows - 1.001)
    const placeZ = Math.min(Math.max((z - lowZ) / cell, 0), depths - 1.001)
    const column = Math.floor(placeX)
    const row = Math.floor(placeY)
    const depth = Math.floor(placeZ)
    const shareX = placeX - column
    const shareY = placeY - row
    const shareZ = placeZ - depth
    const nearLowLeft = valueAt(column, row, depth)
    const nearLowRight = valueAt(column + 1, row, depth)
    const nearHighLeft = valueAt(column, row + 1, depth)
    const nearHighRight = valueAt(column + 1, row + 1, depth)
    const farLowLeft = valueAt(column, row, depth + 1)
    const farLowRight = valueAt(column + 1, row, depth + 1)
    const farHighLeft = valueAt(column, row + 1, depth + 1)
    const farHighRight = valueAt(column + 1, row + 1, depth + 1)
    const nearLow = nearLowLeft + (nearLowRight - nearLowLeft) * shareX
    const nearHigh = nearHighLeft + (nearHighRight - nearHighLeft) * shareX
    const farLow = farLowLeft + (farLowRight - farLowLeft) * shareX
    const farHigh = farHighLeft + (farHighRight - farHighLeft) * shareX
    const near = nearLow + (nearHigh - nearLow) * shareY
    const far = farLow + (farHigh - farLow) * shareY
    const slopeX =
      ((nearLowRight - nearLowLeft) * (1 - shareY) + (nearHighRight - nearHighLeft) * shareY) * (1 - shareZ) +
      ((farLowRight - farLowLeft) * (1 - shareY) + (farHighRight - farHighLeft) * shareY) * shareZ
    const slopeY = (nearHigh - nearLow) * (1 - shareZ) + (farHigh - farLow) * shareZ
    const slopeZ = far - near
    const length = Math.sqrt(slopeX * slopeX + slopeY * slopeY + slopeZ * slopeZ) || 1
    target[0] = near + slopeZ * shareZ
    target[1] = slopeX / length
    target[2] = slopeY / length
    target[3] = slopeZ / length
  }

  return { restingField, restingNormal, settleOnBody, sampleInto }
}

export type BodySurface = ReturnType<typeof createBodySurface>
