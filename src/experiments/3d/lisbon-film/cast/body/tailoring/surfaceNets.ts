import type { SolidShape } from './garmentMesh'

export type Field = (x: number, y: number, z: number) => number
export type Bounds = readonly [from: readonly [number, number, number], to: readonly [number, number, number]]

const BLOCK = 4
const SLOPE_STEP = 0.0003

function sampleField(field: Field, [from]: Bounds, sizes: readonly number[], cell: number) {
  const [columns, rows, layers] = sizes
  const values = new Float32Array(columns * rows * layers)
  const reach = cell * BLOCK
  for (let layer = 0; layer < layers; layer += BLOCK) {
    for (let row = 0; row < rows; row += BLOCK) {
      for (let column = 0; column < columns; column += BLOCK) {
        const middle = field(from[0] + (column + BLOCK / 2) * cell, from[1] + (row + BLOCK / 2) * cell, from[2] + (layer + BLOCK / 2) * cell)
        const isFar = Math.abs(middle) > reach * 1.5
        for (let innerLayer = layer; innerLayer < Math.min(layers, layer + BLOCK); innerLayer++) {
          for (let innerRow = row; innerRow < Math.min(rows, row + BLOCK); innerRow++) {
            for (let innerColumn = column; innerColumn < Math.min(columns, column + BLOCK); innerColumn++) {
              const value = isFar ? middle : field(from[0] + innerColumn * cell, from[1] + innerRow * cell, from[2] + innerLayer * cell)
              values[(innerLayer * rows + innerRow) * columns + innerColumn] = value
            }
          }
        }
      }
    }
  }
  return values
}

function addSlope(field: Field, x: number, y: number, z: number, normals: number[]) {
  const first = field(x + SLOPE_STEP, y - SLOPE_STEP, z - SLOPE_STEP)
  const second = field(x - SLOPE_STEP, y - SLOPE_STEP, z + SLOPE_STEP)
  const third = field(x - SLOPE_STEP, y + SLOPE_STEP, z - SLOPE_STEP)
  const fourth = field(x + SLOPE_STEP, y + SLOPE_STEP, z + SLOPE_STEP)
  const slopeX = first - second - third + fourth
  const slopeY = -first - second + third + fourth
  const slopeZ = -first + second - third + fourth
  const steepness = Math.hypot(slopeX, slopeY, slopeZ) || 1
  normals.push(slopeX / steepness, slopeY / steepness, slopeZ / steepness)
}

export function buildSurface(field: Field, bounds: Bounds, cell: number): SolidShape {
  const [from, to] = bounds
  const sizes = [0, 1, 2].map(axis => Math.ceil((to[axis] - from[axis]) / cell) + 1)
  const [columns, rows, layers] = sizes
  const values = sampleField(field, bounds, sizes, cell)
  const steps = [1, columns, columns * rows]
  const vertexAt = new Int32Array(values.length).fill(-1)
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  const place = [0, 0, 0]

  for (let layer = 0; layer < layers - 1; layer++) {
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const here = (layer * rows + row) * columns + column
        let crossings = 0
        place.fill(0)
        for (let axis = 0; axis < 3; axis++) {
          const second = (axis + 1) % 3
          const third = (axis + 2) % 3
          for (let corner = 0; corner < 4; corner++) {
            const start = here + (corner & 1) * steps[second] + (corner >> 1) * steps[third]
            const first = values[start]
            const last = values[start + steps[axis]]
            if (first < 0 === last < 0) continue
            crossings++
            place[axis] += first / (first - last)
            place[second] += corner & 1
            place[third] += corner >> 1
          }
        }
        if (crossings === 0) continue
        vertexAt[here] = positions.length / 3
        const x = from[0] + (column + place[0] / crossings) * cell
        const y = from[1] + (row + place[1] / crossings) * cell
        const z = from[2] + (layer + place[2] / crossings) * cell
        positions.push(x, y, z)
        addSlope(field, x, y, z, normals)
      }
    }
  }

  const spans = [columns, rows, layers]
  for (let layer = 0; layer < layers - 1; layer++) {
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const here = (layer * rows + row) * columns + column
        const spot = [column, row, layer]
        for (let axis = 0; axis < 3; axis++) {
          const second = (axis + 1) % 3
          const third = (axis + 2) % 3
          if (spot[second] === 0 || spot[third] === 0 || spot[axis] >= spans[axis] - 1) continue
          const isInside = values[here] < 0
          if (isInside === values[here + steps[axis]] < 0) continue
          const corners = [here, here - steps[second], here - steps[second] - steps[third], here - steps[third]].map(cellIndex => vertexAt[cellIndex])
          if (corners.some(corner => corner < 0)) continue
          const [first, next, opposite, last] = isInside ? corners : [corners[0], corners[3], corners[2], corners[1]]
          indices.push(first, next, opposite, first, opposite, last)
        }
      }
    }
  }
  return { positions, normals, indices }
}

export const softUnion = (first: number, second: number, softness: number) => {
  const closeness = Math.max(0, softness - Math.abs(first - second)) / softness
  return Math.min(first, second) - closeness * closeness * softness * 0.25
}

export const softCut = (body: number, cutter: number, softness: number) => -softUnion(-body, cutter, softness)

export type Point = readonly [number, number, number]

export function limbDistance(x: number, y: number, z: number, from: Point, to: Point, fromRadius: number, toRadius: number) {
  const alongX = to[0] - from[0]
  const alongY = to[1] - from[1]
  const alongZ = to[2] - from[2]
  const offsetX = x - from[0]
  const offsetY = y - from[1]
  const offsetZ = z - from[2]
  const share = Math.min(1, Math.max(0, (offsetX * alongX + offsetY * alongY + offsetZ * alongZ) / (alongX * alongX + alongY * alongY + alongZ * alongZ)))
  return Math.hypot(offsetX - alongX * share, offsetY - alongY * share, offsetZ - alongZ * share) - (fromRadius + (toRadius - fromRadius) * share)
}

export function eggDistance(x: number, y: number, z: number, centre: Point, radii: Point) {
  const placeX = (x - centre[0]) / radii[0]
  const placeY = (y - centre[1]) / radii[1]
  const placeZ = (z - centre[2]) / radii[2]
  const reach = Math.hypot(placeX, placeY, placeZ)
  const steepness = Math.hypot(placeX / radii[0], placeY / radii[1], placeZ / radii[2])
  return steepness < 0.000001 ? -Math.min(...radii) : (reach * (reach - 1)) / steepness
}
