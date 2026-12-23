import { clamp } from './forms'
import type { SkinGrid } from './skinGrid'

function blurLines(source: Float32Array, target: Float32Array, lines: number, length: number, lineStride: number, stepStride: number, reach: number, isLoop: boolean) {
  const at = (step: number) => (isLoop ? (step + length) % length : clamp(step, 0, length - 1))
  for (let line = 0; line < lines; line++) {
    for (let axis = 0; axis < 3; axis++) {
      const base = line * lineStride + axis
      let total = 0
      for (let step = -reach; step <= reach; step++) total += source[base + at(step) * stepStride]
      for (let step = 0; step < length; step++) {
        target[base + step * stepStride] = total / (reach * 2 + 1)
        total += source[base + at(step + reach + 1) * stepStride] - source[base + at(step - reach) * stepStride]
      }
    }
  }
}

function blurSurface(points: Float32Array, { rows, width }: SkinGrid, reach: number) {
  const blurred = points.slice(0, rows * width * 3)
  const halfway = new Float32Array(blurred.length)
  for (let pass = 0; pass < 2; pass++) {
    blurLines(blurred, halfway, rows, width - 1, width * 3, 3, reach, true)
    for (let row = 0; row < rows; row++) halfway.copyWithin((row * width + width - 1) * 3, row * width * 3, row * width * 3 + 3)
    blurLines(halfway, blurred, width, rows, 3, width * 3, reach, false)
  }
  return blurred
}

export function measureHollows(points: Float32Array, normals: Float32Array, grid: SkinGrid) {
  const vertices = grid.rows * grid.width
  const hollows = new Float32Array(vertices)
  for (const [reach, strength] of [
    [1, 48],
    [4, 20],
  ]) {
    const blurred = blurSurface(points, grid, reach)
    for (let vertex = 0; vertex < vertices; vertex++) {
      const offset = vertex * 3
      let sunk = 0
      for (let axis = 0; axis < 3; axis++) sunk += (blurred[offset + axis] - points[offset + axis]) * normals[offset + axis]
      hollows[vertex] += sunk * strength
    }
  }
  return hollows
}
