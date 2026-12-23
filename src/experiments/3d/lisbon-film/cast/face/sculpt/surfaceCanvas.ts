import { BufferAttribute, BufferGeometry } from 'three'
import { EXPRESSION_ORDER } from './expressions'

export const BLEND_ORDER = [...EXPRESSION_ORDER, 'upperLid', 'lowerLid'] as const
export const BLEND_COUNT = BLEND_ORDER.length
export const SMILE = BLEND_ORDER.indexOf('smile')
export const UPPER_LID = BLEND_ORDER.indexOf('upperLid')
export const LOWER_LID = BLEND_ORDER.indexOf('lowerLid')

const attribute = (values: Float32Array, size: number, count: number) => new BufferAttribute(values.subarray(0, count * size), size)

export class SurfaceCanvas {
  count = 0
  readonly points: Float32Array
  readonly colors: Float32Array
  readonly traits: Float32Array
  readonly moves: Float32Array[]
  readonly faces: number[] = []
  readonly welds: number[] = []
  readonly capacity: number

  constructor(capacity: number) {
    this.capacity = capacity
    this.points = new Float32Array(capacity * 3)
    this.colors = new Float32Array(capacity * 3)
    this.traits = new Float32Array(capacity * 4)
    this.moves = BLEND_ORDER.map(() => new Float32Array(capacity * 3))
  }

  addPoint(x: number, y: number, z: number) {
    const offset = this.count * 3
    this.points[offset] = x
    this.points[offset + 1] = y
    this.points[offset + 2] = z
    return this.count++
  }

  setMove(blend: number, vertex: number, x: number, y: number, z: number) {
    const move = this.moves[blend]
    move[vertex * 3] = x
    move[vertex * 3 + 1] = y
    move[vertex * 3 + 2] = z
  }

  setColor(vertex: number, red: number, green: number, blue: number) {
    this.colors[vertex * 3] = red
    this.colors[vertex * 3 + 1] = green
    this.colors[vertex * 3 + 2] = blue
  }

  setTraits(vertex: number, openness: number, gloss: number, thinness: number, lidReach: number) {
    this.traits.set([openness, gloss, thinness, lidReach], vertex * 4)
  }

  stitch(upper: (step: number) => number, lower: (step: number) => number, steps: number) {
    for (let step = 0; step < steps; step++) {
      const topLeft = upper(step)
      const topRight = upper(step + 1)
      const lowLeft = lower(step)
      const lowRight = lower(step + 1)
      this.faces.push(topLeft, lowLeft, lowRight, topLeft, lowRight, topRight)
    }
  }

  weld(first: number, second: number) {
    this.welds.push(first, second)
  }

  normalsWith(move: Float32Array | null) {
    const { count, faces, welds } = this
    const points = move ? this.points.map((value, index) => value + move[index]) : this.points
    const normals = new Float32Array(this.capacity * 3)
    for (let face = 0; face < faces.length; face += 3) {
      const first = faces[face] * 3
      const second = faces[face + 1] * 3
      const third = faces[face + 2] * 3
      const alongX = points[second] - points[first]
      const alongY = points[second + 1] - points[first + 1]
      const alongZ = points[second + 2] - points[first + 2]
      const acrossX = points[third] - points[first]
      const acrossY = points[third + 1] - points[first + 1]
      const acrossZ = points[third + 2] - points[first + 2]
      const x = alongY * acrossZ - alongZ * acrossY
      const y = alongZ * acrossX - alongX * acrossZ
      const z = alongX * acrossY - alongY * acrossX
      for (const corner of [first, second, third]) {
        normals[corner] += x
        normals[corner + 1] += y
        normals[corner + 2] += z
      }
    }
    for (let pair = 0; pair < welds.length; pair += 2) {
      for (let axis = 0; axis < 3; axis++) {
        const total = normals[welds[pair] * 3 + axis] + normals[welds[pair + 1] * 3 + axis]
        normals[welds[pair] * 3 + axis] = total
        normals[welds[pair + 1] * 3 + axis] = total
      }
    }
    for (let vertex = 0; vertex < count * 3; vertex += 3) {
      const length = Math.sqrt(normals[vertex] ** 2 + normals[vertex + 1] ** 2 + normals[vertex + 2] ** 2)
      if (length === 0) {
        normals[vertex + 2] = 1
        continue
      }
      normals[vertex] /= length
      normals[vertex + 1] /= length
      normals[vertex + 2] /= length
    }
    return normals
  }

  build(normals: Float32Array, hasMovingNormals = true) {
    const { count } = this
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', attribute(this.points, 3, count))
    geometry.setAttribute('normal', attribute(normals, 3, count))
    geometry.setAttribute('color', attribute(this.colors, 3, count))
    geometry.setAttribute('skinTraits', attribute(this.traits, 4, count))
    geometry.setIndex(this.faces)
    geometry.morphTargetsRelative = true
    geometry.morphAttributes.position = this.moves.map(move => attribute(move, 3, count))
    if (!hasMovingNormals) return geometry
    geometry.morphAttributes.normal = this.moves.map(move => {
      const moved = this.normalsWith(move)
      for (let index = 0; index < count * 3; index++) moved[index] -= normals[index]
      return attribute(moved, 3, count)
    })
    return geometry
  }
}
