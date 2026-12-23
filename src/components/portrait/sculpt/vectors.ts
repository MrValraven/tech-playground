import type { Point } from './fieldMath'

export function add(first: Point, second: Point): Point {
  return [first[0] + second[0], first[1] + second[1], first[2] + second[2]]
}

export function subtract(first: Point, second: Point): Point {
  return [first[0] - second[0], first[1] - second[1], first[2] - second[2]]
}

export function scaled(vector: Point, amount: number): Point {
  return [vector[0] * amount, vector[1] * amount, vector[2] * amount]
}

export function dot(first: Point, second: Point) {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2]
}

export function cross(first: Point, second: Point): Point {
  return [
    first[1] * second[2] - first[2] * second[1],
    first[2] * second[0] - first[0] * second[2],
    first[0] * second[1] - first[1] * second[0],
  ]
}

export function lengthOf(vector: Point) {
  return Math.hypot(vector[0], vector[1], vector[2])
}

export function normalised(vector: Point): Point {
  return scaled(vector, 1 / (lengthOf(vector) || 1))
}

export function mixPoints(first: Point, second: Point, share: number): Point {
  return [
    first[0] + (second[0] - first[0]) * share,
    first[1] + (second[1] - first[1]) * share,
    first[2] + (second[2] - first[2]) * share,
  ]
}

export function withoutPart(vector: Point, direction: Point): Point {
  return subtract(vector, scaled(direction, dot(vector, direction)))
}

export interface Placement {
  origin: Point
  right: Point
  up: Point
  forward: Point
}

export const UNMOVED: Placement = {
  origin: [0, 0, 0],
  right: [1, 0, 0],
  up: [0, 1, 0],
  forward: [0, 0, 1],
}

export function placementFrom(origin: Point, up: Point, forward: Point): Placement {
  const straightUp = normalised(up)
  const straightForward = normalised(withoutPart(forward, straightUp))
  return { origin, up: straightUp, forward: straightForward, right: cross(straightUp, straightForward) }
}

export function turned(placement: Placement, [x, y, z]: Point): Point {
  const { right, up, forward } = placement
  return [
    right[0] * x + up[0] * y + forward[0] * z,
    right[1] * x + up[1] * y + forward[1] * z,
    right[2] * x + up[2] * y + forward[2] * z,
  ]
}

export function placed(placement: Placement, point: Point): Point {
  return add(placement.origin, turned(placement, point))
}
