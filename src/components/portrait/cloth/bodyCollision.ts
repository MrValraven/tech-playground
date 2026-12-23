import type { Point } from '../sculpt/fieldMath'

export interface CollisionBody {
  values: Float32Array
  sample: (x: number, y: number, z: number, normal: Float32Array) => number
}

export interface FieldBounds {
  low: Point
  high: Point
  cell: number
}

type GridReading = (x: number, y: number, z: number, index: number) => number

export function bakeSymmetricField(field: GridReading, bounds: FieldBounds): CollisionBody {
  const { low, high, cell } = bounds
  const countX = Math.ceil((high[0] - low[0]) / cell) + 1
  const countY = Math.ceil((high[1] - low[1]) / cell) + 1
  const countZ = Math.ceil((high[2] - low[2]) / cell) + 1
  const values = new Float32Array(countX * countY * countZ)
  for (let slice = 0, index = 0; slice < countZ; slice++) {
    for (let row = 0; row < countY; row++) {
      for (let column = 0; column < countX; column++, index++) {
        values[index] = field(low[0] + column * cell, low[1] + row * cell, low[2] + slice * cell, index)
      }
    }
  }
  const rowStride = countX
  const sliceStride = countX * countY
  const hold = (value: number, count: number) => (value < 0 ? 0 : value > count - 1.001 ? count - 1.001 : value)

  const sample = (x: number, y: number, z: number, normal: Float32Array) => {
    const side = x < 0 ? -1 : 1
    const gridX = hold((x * side - low[0]) / cell, countX)
    const gridY = hold((y - low[1]) / cell, countY)
    const gridZ = hold((z - low[2]) / cell, countZ)
    const column = Math.floor(gridX)
    const row = Math.floor(gridY)
    const slice = Math.floor(gridZ)
    const shareX = gridX - column
    const shareY = gridY - row
    const shareZ = gridZ - slice
    const base = slice * sliceStride + row * rowStride + column
    const nearLow = values[base]
    const nearLowEast = values[base + 1]
    const nearHigh = values[base + rowStride]
    const nearHighEast = values[base + rowStride + 1]
    const farLow = values[base + sliceStride]
    const farLowEast = values[base + sliceStride + 1]
    const farHigh = values[base + sliceStride + rowStride]
    const farHighEast = values[base + sliceStride + rowStride + 1]
    const nearBottom = nearLow + (nearLowEast - nearLow) * shareX
    const nearTop = nearHigh + (nearHighEast - nearHigh) * shareX
    const farBottom = farLow + (farLowEast - farLow) * shareX
    const farTop = farHigh + (farHighEast - farHigh) * shareX
    const near = nearBottom + (nearTop - nearBottom) * shareY
    const far = farBottom + (farTop - farBottom) * shareY
    const restY = 1 - shareY
    const slopeX =
      ((nearLowEast - nearLow) * restY + (nearHighEast - nearHigh) * shareY) * (1 - shareZ) +
      ((farLowEast - farLow) * restY + (farHighEast - farHigh) * shareY) * shareZ
    const slopeY = (nearTop - nearBottom) * (1 - shareZ) + (farTop - farBottom) * shareZ
    const slopeZ = far - near
    const length = Math.sqrt(slopeX * slopeX + slopeY * slopeY + slopeZ * slopeZ) + 1e-9
    normal[0] = (slopeX / length) * side
    normal[1] = slopeY / length
    normal[2] = slopeZ / length
    return near + (far - near) * shareZ
  }
  return { values, sample }
}

const armNormal = new Float32Array(3)

export function withArms(torso: CollisionBody, readJoints: () => readonly Point[], radii: readonly number[]): CollisionBody {
  const sample = (x: number, y: number, z: number, normal: Float32Array) => {
    let nearest = torso.sample(x, y, z, normal)
    const side = x < 0 ? -1 : 1
    const joints = readJoints()
    for (let bone = 0; bone < 2; bone++) {
      const start = joints[bone]
      const end = joints[bone + 1]
      const axisX = end[0] - start[0]
      const axisY = end[1] - start[1]
      const axisZ = end[2] - start[2]
      const fromX = x * side - start[0]
      const fromY = y - start[1]
      const fromZ = z - start[2]
      const along = (fromX * axisX + fromY * axisY + fromZ * axisZ) / (axisX * axisX + axisY * axisY + axisZ * axisZ)
      const share = along < 0 ? 0 : along > 1 ? 1 : along
      armNormal[0] = fromX - axisX * share
      armNormal[1] = fromY - axisY * share
      armNormal[2] = fromZ - axisZ * share
      const reach = Math.sqrt(armNormal[0] ** 2 + armNormal[1] ** 2 + armNormal[2] ** 2) + 1e-9
      const distance = reach - radii[bone] - (radii[bone + 1] - radii[bone]) * share
      if (distance < nearest) {
        nearest = distance
        normal[0] = (armNormal[0] / reach) * side
        normal[1] = armNormal[1] / reach
        normal[2] = armNormal[2] / reach
      }
    }
    return nearest
  }
  return { values: torso.values, sample }
}
