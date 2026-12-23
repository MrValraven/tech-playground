import { mix } from '../sculpt/fieldMath'
import type { DistanceField, Point } from '../sculpt/fieldMath'

export interface ScalpCap {
  points: Float32Array<ArrayBuffer>
  normals: Float32Array<ArrayBuffer>
  cover: Float32Array<ArrayBuffer>
  indices: Uint32Array<ArrayBuffer>
}

const COLUMNS = 160
const ROWS = 90

export interface ScalpCapPlan {
  pointAt: (azimuth: number, elevation: number, lift: number) => Point
  headField: DistanceField
  coverAt: DistanceField
  lowestElevation: number
}

export function buildScalpCap({ pointAt, headField, coverAt, lowestElevation }: ScalpCapPlan): ScalpCap {
  const points = new Float32Array((COLUMNS + 1) * (ROWS + 1) * 3)
  const normals = new Float32Array(points.length)
  const cover = new Float32Array(points.length / 3)
  const indices: number[] = []
  for (let row = 0; row <= ROWS; row++) {
    const elevation = mix(lowestElevation, Math.PI / 2, row / ROWS)
    for (let column = 0; column <= COLUMNS; column++) {
      const azimuth = (column / COLUMNS) * Math.PI * 2 - Math.PI
      const index = row * (COLUMNS + 1) + column
      const [x, y, z] = pointAt(azimuth, elevation, 0.006)
      points.set([x, y, z], index * 3)
      const reach = 0.01
      const slopeX = headField(x + reach, y, z) - headField(x - reach, y, z)
      const slopeY = headField(x, y + reach, z) - headField(x, y - reach, z)
      const slopeZ = headField(x, y, z + reach) - headField(x, y, z - reach)
      const length = Math.hypot(slopeX, slopeY, slopeZ) || 1
      normals.set([slopeX / length, slopeY / length, slopeZ / length], index * 3)
      cover[index] = coverAt(x, y, z)
      if (row === ROWS || column === COLUMNS) continue
      const above = index + COLUMNS + 1
      indices.push(index, index + 1, above + 1, index, above + 1, above)
    }
  }
  const kept: number[] = []
  for (let corner = 0; corner < indices.length; corner += 3) {
    if (cover[indices[corner]] + cover[indices[corner + 1]] + cover[indices[corner + 2]] > 0) {
      kept.push(indices[corner], indices[corner + 1], indices[corner + 2])
    }
  }
  return { points, normals, cover, indices: new Uint32Array(kept) }
}
