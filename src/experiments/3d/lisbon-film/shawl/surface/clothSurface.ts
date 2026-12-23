import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three'
import { SIDE } from '../cloth/weave'
import type { DrawnPart } from './lighterShadow'

const FINENESS = 3
export const FINE_SIDE = (SIDE - 1) * FINENESS + 1
const VERTICES = FINE_SIDE * FINE_SIDE

const shares = new Float64Array(FINENESS * 4)
for (let step = 0; step < FINENESS; step++) {
  const share = step / FINENESS
  const square = share * share
  const cube = square * share
  shares[step * 4] = (-cube + 2 * square - share) / 2
  shares[step * 4 + 1] = (3 * cube - 5 * square + 2) / 2
  shares[step * 4 + 2] = (-3 * cube + 4 * square + share) / 2
  shares[step * 4 + 3] = (cube - square) / 2
}

function refineLine(source: Float64Array, start: number, stride: number, target: Float64Array | Float32Array, targetStart: number, targetStride: number) {
  const last = start + (SIDE - 1) * stride
  for (let axis = 0; axis < 3; axis++) {
    let before = source[start + axis] * 2 - source[start + stride + axis]
    let from = source[start + axis]
    let to = source[start + stride + axis]
    let place = targetStart + axis
    for (let cell = 0; cell < SIDE - 1; cell++) {
      const next = start + (cell + 2) * stride
      const after = next <= last ? source[next + axis] : to * 2 - from
      target[place] = from
      place += targetStride
      for (let step = 1; step < FINENESS; step++) {
        const share = step * 4
        target[place] = before * shares[share] + from * shares[share + 1] + to * shares[share + 2] + after * shares[share + 3]
        place += targetStride
      }
      before = from
      from = to
      to = after
    }
    target[place] = from
  }
}

function weaveTriangles(stride: number) {
  const indices: number[] = []
  const below = FINE_SIDE * stride
  for (let row = 0; row < FINE_SIDE - 1; row += stride) {
    for (let column = 0; column < FINE_SIDE - 1; column += stride) {
      const corner = row * FINE_SIDE + column
      const isSlanted = (row + column) % (stride * 2) === 0
      if (isSlanted) indices.push(corner, corner + below, corner + stride, corner + stride, corner + below, corner + below + stride)
      else indices.push(corner, corner + below, corner + below + stride, corner, corner + below + stride, corner + stride)
    }
  }
  return indices
}

const fineTriangles = weaveTriangles(1)
const shadowTriangles = weaveTriangles(FINENESS)
export const FINE_PART: DrawnPart = { start: 0, count: fineTriangles.length }
export const SHADOW_PART: DrawnPart = { start: fineTriangles.length, count: shadowTriangles.length }

export class ClothSurface {
  readonly geometry = new BufferGeometry()
  private readonly positions = new BufferAttribute(new Float32Array(VERTICES * 3), 3).setUsage(DynamicDrawUsage)
  private readonly normals = new BufferAttribute(new Float32Array(VERTICES * 3), 3).setUsage(DynamicDrawUsage)
  private readonly halfway = new Float64Array(SIDE * FINE_SIDE * 3)

  constructor() {
    const places = new Float32Array(VERTICES * 2)
    for (let vertex = 0; vertex < VERTICES; vertex++) {
      places[vertex * 2] = (vertex % FINE_SIDE) / (FINE_SIDE - 1)
      places[vertex * 2 + 1] = Math.floor(vertex / FINE_SIDE) / (FINE_SIDE - 1)
    }
    this.geometry.setAttribute('position', this.positions)
    this.geometry.setAttribute('normal', this.normals)
    this.geometry.setAttribute('uv', new BufferAttribute(places, 2))
    this.geometry.setIndex(new BufferAttribute(new Uint16Array([...fineTriangles, ...shadowTriangles]), 1))
  }

  upload(grid: Float64Array) {
    const { halfway } = this
    const positions = this.positions.array as Float32Array
    for (let row = 0; row < SIDE; row++) refineLine(grid, row * SIDE * 3, 3, halfway, row * FINE_SIDE * 3, 3)
    for (let column = 0; column < FINE_SIDE; column++) refineLine(halfway, column * 3, FINE_SIDE * 3, positions, column * 3, FINE_SIDE * 3)
    this.faceOutward(positions, this.normals.array as Float32Array)
    this.positions.needsUpdate = true
    this.normals.needsUpdate = true
  }

  private faceOutward(positions: Float32Array, normals: Float32Array) {
    const stride = FINE_SIDE * 3
    for (let row = 0; row < FINE_SIDE; row++) {
      const above = row === 0 ? 0 : stride
      const below = row === FINE_SIDE - 1 ? 0 : stride
      for (let column = 0; column < FINE_SIDE; column++) {
        const start = row * stride + column * 3
        const left = start - (column === 0 ? 0 : 3)
        const right = start + (column === FINE_SIDE - 1 ? 0 : 3)
        const acrossX = positions[right] - positions[left]
        const acrossY = positions[right + 1] - positions[left + 1]
        const acrossZ = positions[right + 2] - positions[left + 2]
        const downX = positions[start + below] - positions[start - above]
        const downY = positions[start + below + 1] - positions[start - above + 1]
        const downZ = positions[start + below + 2] - positions[start - above + 2]
        const x = downY * acrossZ - downZ * acrossY
        const y = downZ * acrossX - downX * acrossZ
        const z = downX * acrossY - downY * acrossX
        const scale = 1 / (Math.sqrt(x * x + y * y + z * z) + 1e-12)
        normals[start] = x * scale
        normals[start + 1] = y * scale
        normals[start + 2] = z * scale
      }
    }
  }

  dispose() {
    this.geometry.dispose()
  }
}
