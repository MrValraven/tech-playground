import { clamp, ellipsoid, mix, softCarve, softUnion } from './fieldMath'
import type { Point } from './fieldMath'

export interface RoundedForm {
  centre: Point
  radii: Point
  turn: number
  lean: number
}

export interface NoseShape {
  ridge: readonly Point[]
  ridgeRadii: readonly number[]
  flank: readonly Point[]
  flankRadii: readonly number[]
  tip: RoundedForm
  wing: RoundedForm
  nostril: RoundedForm
  column: readonly [Point, Point]
  columnRadii: readonly [number, number]
  passage: readonly [Point, Point]
  passageRadii: readonly [number, number]
  blends: { ridge: number; flank: number; tip: number; column: number; wing: number; face: number; nostril: number; passage: number }
  zone: { halfWidth: number; low: number; high: number; behind: number }
}

function rounded(side: number, y: number, z: number, { centre, radii, turn, lean }: RoundedForm) {
  const offsetX = side - centre[0]
  const offsetY = y - centre[1]
  const offsetZ = z - centre[2]
  const across = offsetX * Math.cos(turn) + offsetZ * Math.sin(turn)
  const forward = offsetZ * Math.cos(turn) - offsetX * Math.sin(turn)
  const upward = offsetY * Math.cos(lean) - forward * Math.sin(lean)
  const along = forward * Math.cos(lean) + offsetY * Math.sin(lean)
  return ellipsoid(across, upward, along, radii[0], radii[1], radii[2])
}

function taperedLimb(side: number, y: number, z: number, start: Point, end: Point, startRadius: number, endRadius: number) {
  const axisX = end[0] - start[0]
  const axisY = end[1] - start[1]
  const axisZ = end[2] - start[2]
  const fromX = side - start[0]
  const fromY = y - start[1]
  const fromZ = z - start[2]
  const share = clamp((fromX * axisX + fromY * axisY + fromZ * axisZ) / (axisX * axisX + axisY * axisY + axisZ * axisZ), 0, 1)
  const offX = fromX - axisX * share
  const offY = fromY - axisY * share
  const offZ = fromZ - axisZ * share
  return Math.sqrt(offX * offX + offY * offY + offZ * offZ) - mix(startRadius, endRadius, share * share * (3 - 2 * share))
}

function softPath(side: number, y: number, z: number, points: readonly Point[], radii: readonly number[], blend: number) {
  let nearest = taperedLimb(side, y, z, points[0], points[1], radii[0], radii[1])
  for (let index = 1; index < points.length - 1; index++) {
    nearest = softUnion(nearest, taperedLimb(side, y, z, points[index], points[index + 1], radii[index], radii[index + 1]), blend)
  }
  return nearest
}

export function createNose(nose: NoseShape) {
  const { ridge, ridgeRadii, flank, flankRadii, tip, wing, nostril, column, columnRadii, passage, passageRadii, blends, zone } = nose

  return function addNose(face: number, side: number, y: number, z: number) {
    if (side >= zone.halfWidth || y <= zone.low || y >= zone.high || z <= zone.behind) return face
    let shape = softPath(side, y, z, ridge, ridgeRadii, blends.ridge)
    shape = softUnion(shape, softPath(side, y, z, flank, flankRadii, blends.ridge), blends.flank)
    shape = softUnion(shape, rounded(side, y, z, tip), blends.tip)
    shape = softUnion(shape, taperedLimb(side, y, z, column[0], column[1], columnRadii[0], columnRadii[1]), blends.column)
    shape = softUnion(shape, rounded(side, y, z, wing), blends.wing)
    const opened = softCarve(softUnion(face, shape, blends.face), rounded(side, y, z, nostril), blends.nostril)
    return softCarve(opened, taperedLimb(side, y, z, passage[0], passage[1], passageRadii[0], passageRadii[1]), blends.passage)
  }
}
