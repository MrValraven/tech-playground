import type { DistanceFunction } from './formFields'

interface SculptBounds {
  minimum: readonly [number, number, number]
  maximum: readonly [number, number, number]
  cell: number
}

export interface SculptedSurface {
  points: Float32Array<ArrayBuffer>
  normals: Float32Array<ArrayBuffer>
  indices: Uint32Array<ArrayBuffer>
}

const BLOCK = 6
const SMOOTHING_STEPS = 2
const SLOPE_STEP = 0.0015

export function sculptSurface(
  distanceAt: DistanceFunction,
  { minimum, maximum, cell }: SculptBounds,
): SculptedSurface {
  const columns = Math.ceil((maximum[0] - minimum[0]) / cell) + 1
  const rows = Math.ceil((maximum[1] - minimum[1]) / cell) + 1
  const depths = Math.ceil((maximum[2] - minimum[2]) / cell) + 1
  const values = new Float32Array(columns * rows * depths)
  const band = BLOCK * cell * 1.2
  const indexOf = (column: number, row: number, depth: number) => (depth * rows + row) * columns + column

  for (let depth = 0; depth < depths; depth += BLOCK) {
    for (let row = 0; row < rows; row += BLOCK) {
      for (let column = 0; column < columns; column += BLOCK) {
        const centre = distanceAt(
          minimum[0] + (column + BLOCK / 2) * cell,
          minimum[1] + (row + BLOCK / 2) * cell,
          minimum[2] + (depth + BLOCK / 2) * cell,
        )
        const isNearSurface = Math.abs(centre) < band
        for (let innerDepth = depth; innerDepth < Math.min(depth + BLOCK, depths); innerDepth++) {
          for (let innerRow = row; innerRow < Math.min(row + BLOCK, rows); innerRow++) {
            for (let innerColumn = column; innerColumn < Math.min(column + BLOCK, columns); innerColumn++) {
              values[indexOf(innerColumn, innerRow, innerDepth)] = isNearSurface
                ? distanceAt(
                    minimum[0] + innerColumn * cell,
                    minimum[1] + innerRow * cell,
                    minimum[2] + innerDepth * cell,
                  )
                : centre
            }
          }
        }
      }
    }
  }

  const cornerSteps = [0, 1, columns, columns + 1].flatMap(step => [step, step + columns * rows])
  const vertexOfCell = new Int32Array(values.length).fill(-1)
  const points: number[] = []
  for (let depth = 0; depth < depths - 1; depth++) {
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const index = indexOf(column, row, depth)
        let insideCorners = 0
        for (const step of cornerSteps) if (values[index + step] < 0) insideCorners++
        if (insideCorners === 0 || insideCorners === 8) continue
        vertexOfCell[index] = points.length / 3
        points.push(
          minimum[0] + (column + 0.5) * cell,
          minimum[1] + (row + 0.5) * cell,
          minimum[2] + (depth + 0.5) * cell,
        )
      }
    }
  }

  const normals = new Float32Array(points.length)
  for (let offset = 0; offset < points.length; offset += 3) {
    for (let step = 0; step <= SMOOTHING_STEPS; step++) {
      const x = points[offset]
      const y = points[offset + 1]
      const z = points[offset + 2]
      const rightward = distanceAt(x + SLOPE_STEP, y - SLOPE_STEP, z - SLOPE_STEP)
      const forward = distanceAt(x - SLOPE_STEP, y - SLOPE_STEP, z + SLOPE_STEP)
      const upward = distanceAt(x - SLOPE_STEP, y + SLOPE_STEP, z - SLOPE_STEP)
      const diagonal = distanceAt(x + SLOPE_STEP, y + SLOPE_STEP, z + SLOPE_STEP)
      const slopeX = rightward - forward - upward + diagonal
      const slopeY = upward - rightward - forward + diagonal
      const slopeZ = forward - rightward - upward + diagonal
      const length = Math.hypot(slopeX, slopeY, slopeZ) + 1e-12
      normals[offset] = slopeX / length
      normals[offset + 1] = slopeY / length
      normals[offset + 2] = slopeZ / length
      if (step === SMOOTHING_STEPS) break
      const steepness = Math.max(length / (4 * SLOPE_STEP), 0.4)
      const distance = Math.min(Math.max(distanceAt(x, y, z) / steepness, -cell), cell)
      points[offset] -= normals[offset] * distance
      points[offset + 1] -= normals[offset + 1] * distance
      points[offset + 2] -= normals[offset + 2] * distance
    }
  }

  const indices: number[] = []
  const pushFace = (first: number, second: number, third: number, fourth: number, isFlipped: boolean) => {
    if (first < 0 || second < 0 || third < 0 || fourth < 0) return
    if (isFlipped) indices.push(first, third, second, first, fourth, third)
    else indices.push(first, second, third, first, third, fourth)
  }
  const steps = [1, columns, columns * rows]
  for (let depth = 1; depth < depths - 1; depth++) {
    for (let row = 1; row < rows - 1; row++) {
      for (let column = 1; column < columns - 1; column++) {
        const index = indexOf(column, row, depth)
        const isInside = values[index] < 0
        for (let axis = 0; axis < 3; axis++) {
          if (values[index + steps[axis]] < 0 === isInside) continue
          const second = steps[(axis + 1) % 3]
          const third = steps[(axis + 2) % 3]
          pushFace(
            vertexOfCell[index],
            vertexOfCell[index - second],
            vertexOfCell[index - second - third],
            vertexOfCell[index - third],
            !isInside,
          )
        }
      }
    }
  }

  return { points: new Float32Array(points), normals, indices: new Uint32Array(indices) }
}
