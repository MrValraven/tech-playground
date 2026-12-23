import type { DistanceField } from './fieldMath'

export interface SurfaceMesh {
  points: Float32Array<ArrayBuffer>
  normals: Float32Array<ArrayBuffer>
  hollows: Float32Array<ArrayBuffer>
  thinness: Float32Array<ArrayBuffer>
  growth?: Float32Array<ArrayBuffer>
  indices: Uint32Array<ArrayBuffer>
}

export interface AxisZone {
  from: number
  to: number
  cell: number
}

const BLOCK = 5
const PROJECTION_STEPS = 3
const SLOPE_STEP = 0.0012
const THIN_REACHES = [0.04, 0.08, 0.13]
const HOLLOW_REACHES = [0.02, 0.05, 0.11, 0.2]

export function createAxis(zones: readonly AxisZone[]) {
  const coordinates = [zones[0].from]
  for (const { from, to, cell } of zones) {
    const steps = Math.max(Math.round((to - from) / cell), 1)
    for (let step = 1; step <= steps; step++) coordinates.push(from + ((to - from) * step) / steps)
  }
  return Float64Array.from(coordinates)
}

export function mirrorAxis(zones: readonly AxisZone[]) {
  const half = createAxis(zones)
  const mirrored = new Float64Array(half.length * 2 - 1)
  half.forEach((value, index) => {
    mirrored[half.length - 1 + index] = value
    mirrored[half.length - 1 - index] = -value
  })
  return mirrored
}

function fillValues(distanceAt: DistanceField, xAxis: Float64Array, yAxis: Float64Array, zAxis: Float64Array) {
  const columns = xAxis.length
  const rows = yAxis.length
  const depths = zAxis.length
  const values = new Float32Array(columns * rows * depths)
  const middle = (columns - 1) / 2
  for (let depth = 0; depth < depths; depth += BLOCK) {
    const depthEnd = Math.min(depth + BLOCK, depths)
    for (let row = 0; row < rows; row += BLOCK) {
      const rowEnd = Math.min(row + BLOCK, rows)
      for (let column = middle; column < columns; column += BLOCK) {
        const columnEnd = Math.min(column + BLOCK, columns)
        const halfX = (xAxis[columnEnd - 1] - xAxis[column]) / 2
        const halfY = (yAxis[rowEnd - 1] - yAxis[row]) / 2
        const halfZ = (zAxis[depthEnd - 1] - zAxis[depth]) / 2
        const centre = distanceAt(xAxis[column] + halfX, yAxis[row] + halfY, zAxis[depth] + halfZ)
        const isNear = Math.abs(centre) < Math.hypot(halfX, halfY, halfZ) * 1.25 + 0.03
        for (let innerDepth = depth; innerDepth < depthEnd; innerDepth++) {
          for (let innerRow = row; innerRow < rowEnd; innerRow++) {
            const start = (innerDepth * rows + innerRow) * columns
            for (let innerColumn = column; innerColumn < columnEnd; innerColumn++) {
              const value = isNear ? distanceAt(xAxis[innerColumn], yAxis[innerRow], zAxis[innerDepth]) : centre
              values[start + innerColumn] = value
              values[start + columns - 1 - innerColumn] = value
            }
          }
        }
      }
    }
  }
  return values
}

export function meshSurface(
  distanceAt: DistanceField,
  xAxis: Float64Array,
  yAxis: Float64Array,
  zAxis: Float64Array,
  isKept: (x: number, y: number, z: number) => boolean,
): SurfaceMesh {
  const columns = xAxis.length
  const rows = yAxis.length
  const depths = zAxis.length
  const values = fillValues(distanceAt, xAxis, yAxis, zAxis)
  const layer = columns * rows
  const corners = [0, 1, columns, columns + 1, layer, layer + 1, layer + columns, layer + columns + 1]
  const cornerOffsets = corners.map(corner => [corner % columns, Math.floor((corner % layer) / columns), Math.floor(corner / layer)])
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  const vertexOfCell = new Int32Array(values.length).fill(-1)
  const points: number[] = []
  const cornerValues = new Float64Array(8)

  for (let depth = 0; depth < depths - 1; depth++) {
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const index = (depth * rows + row) * columns + column
        let insideCorners = 0
        for (let corner = 0; corner < 8; corner++) {
          cornerValues[corner] = values[index + corners[corner]]
          if (cornerValues[corner] < 0) insideCorners++
        }
        if (insideCorners === 0 || insideCorners === 8) continue
        let shareX = 0
        let shareY = 0
        let shareZ = 0
        let crossings = 0
        for (const [start, end] of edges) {
          if (cornerValues[start] < 0 === cornerValues[end] < 0) continue
          const share = cornerValues[start] / (cornerValues[start] - cornerValues[end])
          shareX += cornerOffsets[start][0] + (cornerOffsets[end][0] - cornerOffsets[start][0]) * share
          shareY += cornerOffsets[start][1] + (cornerOffsets[end][1] - cornerOffsets[start][1]) * share
          shareZ += cornerOffsets[start][2] + (cornerOffsets[end][2] - cornerOffsets[start][2]) * share
          crossings++
        }
        const x = xAxis[column] + (xAxis[column + 1] - xAxis[column]) * (shareX / crossings)
        const y = yAxis[row] + (yAxis[row + 1] - yAxis[row]) * (shareY / crossings)
        const z = zAxis[depth] + (zAxis[depth + 1] - zAxis[depth]) * (shareZ / crossings)
        if (!isKept(Math.abs(x), y, z)) continue
        vertexOfCell[index] = points.length / 3
        points.push(x, y, z)
      }
    }
  }

  const normals = new Float32Array(points.length)
  const hollows = new Float32Array(points.length / 3)
  const thinness = new Float32Array(points.length / 3)
  for (let offset = 0; offset < points.length; offset += 3) {
    let x = points[offset]
    let y = points[offset + 1]
    let z = points[offset + 2]
    const largestMove = 0.012
    for (let step = 0; step <= PROJECTION_STEPS; step++) {
      const rightward = distanceAt(x + SLOPE_STEP, y - SLOPE_STEP, z - SLOPE_STEP)
      const forward = distanceAt(x - SLOPE_STEP, y - SLOPE_STEP, z + SLOPE_STEP)
      const upward = distanceAt(x - SLOPE_STEP, y + SLOPE_STEP, z - SLOPE_STEP)
      const diagonal = distanceAt(x + SLOPE_STEP, y + SLOPE_STEP, z + SLOPE_STEP)
      const slopeX = rightward - forward - upward + diagonal
      const slopeY = upward - rightward - forward + diagonal
      const slopeZ = forward - rightward - upward + diagonal
      const length = Math.sqrt(slopeX * slopeX + slopeY * slopeY + slopeZ * slopeZ) + 1e-12
      const normalX = slopeX / length
      const normalY = slopeY / length
      const normalZ = slopeZ / length
      if (step === PROJECTION_STEPS) {
        normals[offset] = normalX
        normals[offset + 1] = normalY
        normals[offset + 2] = normalZ
        break
      }
      const distance = (rightward + forward + upward + diagonal) / 4
      const steepness = Math.max(length / (4 * SLOPE_STEP), 0.35)
      const move = Math.min(Math.max(distance / steepness, -largestMove), largestMove)
      x -= normalX * move
      y -= normalY * move
      z -= normalZ * move
    }
    points[offset] = x
    points[offset + 1] = y
    points[offset + 2] = z
    let openness = 0
    let weight = 1
    let total = 0
    for (const reach of HOLLOW_REACHES) {
      const distance = distanceAt(
        x + normals[offset] * reach,
        y + normals[offset + 1] * reach,
        z + normals[offset + 2] * reach,
      )
      openness += weight * Math.min(Math.max(distance / reach, 0), 1)
      total += weight
      weight *= 0.85
    }
    hollows[offset / 3] = 1 - openness / total
    let solidity = 0
    for (const reach of THIN_REACHES) {
      const distance = distanceAt(
        x - normals[offset] * reach,
        y - normals[offset + 1] * reach,
        z - normals[offset + 2] * reach,
      )
      solidity += Math.min(Math.max(-distance / reach, 0), 1)
    }
    thinness[offset / 3] = 1 - solidity / THIN_REACHES.length
  }

  const indices: number[] = []
  const steps = [1, columns, layer]
  for (let depth = 1; depth < depths - 1; depth++) {
    for (let row = 1; row < rows - 1; row++) {
      for (let column = 1; column < columns - 1; column++) {
        const index = (depth * rows + row) * columns + column
        const isInside = values[index] < 0
        for (let axis = 0; axis < 3; axis++) {
          if (values[index + steps[axis]] < 0 === isInside) continue
          const second = steps[(axis + 1) % 3]
          const third = steps[(axis + 2) % 3]
          const corner = vertexOfCell[index]
          const beside = vertexOfCell[index - second]
          const opposite = vertexOfCell[index - second - third]
          const below = vertexOfCell[index - third]
          if (corner < 0 || beside < 0 || opposite < 0 || below < 0) continue
          if (isInside) indices.push(corner, beside, opposite, corner, opposite, below)
          else indices.push(corner, opposite, beside, corner, below, opposite)
        }
      }
    }
  }

  return {
    points: new Float32Array(points),
    normals,
    hollows,
    thinness,
    indices: new Uint32Array(indices),
  }
}
