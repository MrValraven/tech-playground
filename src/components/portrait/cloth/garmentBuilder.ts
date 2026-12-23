import type { Point } from '../sculpt/fieldMath'
import type { GarmentMesh } from './shell'

export interface BuiltVertex {
  point: Point
  normal: Point
  pattern?: readonly [across: number, along: number]
  openness?: number
  looseness?: number
  lining?: number
  panel?: number
  anchor?: Point
  tint?: Point
}

export function normalise(direction: Point): Point {
  const length = Math.hypot(...direction) || 1
  return [direction[0] / length, direction[1] / length, direction[2] / length]
}

export function moveAlong(point: Point, direction: Point, distance: number): Point {
  return [point[0] + direction[0] * distance, point[1] + direction[1] * distance, point[2] + direction[2] * distance]
}

export function createGarmentBuilder() {
  const points: number[] = []
  const normals: number[] = []
  const patterns: number[] = []
  const traits: number[] = []
  const anchors: number[] = []
  const tints: number[] = []
  const indices: number[] = []

  const addVertex = (vertex: BuiltVertex) => {
    const { point, normal, pattern = [0, 0], openness = 1, looseness = 0, lining = 0, panel = 0, anchor = point, tint = [1, 1, 1] } = vertex
    points.push(...point)
    normals.push(...normal.map(value => Math.round(value * 127)), 0)
    patterns.push(...pattern)
    traits.push(...[openness, looseness, lining].map(value => Math.round(Math.min(Math.max(value, 0), 1) * 255)), panel * 80)
    anchors.push(...anchor)
    tints.push(...tint)
    return points.length / 3 - 1
  }

  const addGrid = (rows: number[][], isFlipped = false) => {
    for (let row = 0; row < rows.length - 1; row++) {
      for (let column = 0; column < rows[row].length - 1; column++) {
        const corners = [rows[row][column], rows[row + 1][column], rows[row + 1][column + 1], rows[row][column + 1]]
        if (isFlipped) corners.reverse()
        indices.push(corners[0], corners[1], corners[2], corners[0], corners[2], corners[3])
      }
    }
  }

  const finish = (): GarmentMesh => ({
    points: Float32Array.from(points),
    normals: Int8Array.from(normals),
    patterns: Float32Array.from(patterns),
    traits: Uint8Array.from(traits),
    indices: Uint32Array.from(indices),
    anchors: Float32Array.from(anchors),
    tints: Float32Array.from(tints),
  })

  return { addVertex, addGrid, finish }
}

export type GarmentBuilder = ReturnType<typeof createGarmentBuilder>
