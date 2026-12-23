import type { Point } from '../sculpt/fieldMath'
import { cross } from '../sculpt/vectors'
import { createGarmentBuilder, moveAlong, normalise } from './garmentBuilder'
import type { GarmentBuilder } from './garmentBuilder'
import type { Waist } from './waist'

const AROUND_STEPS = 150
const LOOP_PLACES = [-0.62, 0.62, -1.7, 1.7, 2.75] as const

function facingAt({ at }: ReturnType<Waist['createWaistRing']>, distance: number, reach: number) {
  const before = at(distance - reach)
  const after = at(distance + reach)
  return normalise([before[2] - after[2], 0, after[0] - before[0]])
}

interface StripPlan {
  drop: number
  low: number
  high: number
  offset: number
  thickness: number
}

function buildStrip(builder: GarmentBuilder, { createWaistRing }: Waist, { low, high, offset, thickness, drop }: StripPlan) {
  const round = Math.min(thickness, (high - low) / 2)
  const profile: [y: number, out: number, tilt: number][] = [
    [low, -thickness, -Math.PI / 2],
    [low, -round * 0.4, -1.1],
    [low + round * 0.6, 0, -0.35],
    [low + round * 1.6, 0.004, 0],
    [high - round * 1.6, 0.004, 0],
    [high - round * 0.6, 0, 0.35],
    [high, -round * 0.4, 1.1],
    [high, -thickness, Math.PI / 2],
  ]
  const rows = profile.map(([y, out, tilt]) => {
    const ring = createWaistRing(y - drop, offset)
    return Array.from({ length: AROUND_STEPS + 1 }, (_, step) => {
      const distance = (step / AROUND_STEPS) * ring.around
      const point = ring.at(distance)
      const outward = facingAt(ring, distance, 0.06)
      return builder.addVertex({
        point: moveAlong(point, outward, out),
        normal: normalise([outward[0] * Math.cos(tilt), Math.sin(tilt), outward[2] * Math.cos(tilt)]),
        pattern: [distance > ring.around / 2 ? distance - ring.around + 8.5 : distance, y - high - 3],
        openness: 0.62 + 0.3 * Math.cos(tilt),
      })
    })
  })
  builder.addGrid(rows, true)
}

export function buildWaistband(waist: Waist, drop = 0) {
  const builder = createGarmentBuilder()
  buildStrip(builder, waist, { low: -4.93, high: -4.6, offset: 0.125, thickness: 0.06, drop })
  for (const place of LOOP_PLACES) addLoop(builder, waist, place, drop)
  return builder.finish()
}

function addLoop(builder: GarmentBuilder, { createWaistRing }: Waist, place: number, drop: number) {
  const heights = [-4.94, -4.925, -4.87, -4.76, -4.65, -4.6, -4.585]
  const lifts = [0.128, 0.148, 0.186, 0.192, 0.186, 0.148, 0.128]
  const rows = heights.map((y, row) => {
    const ring = createWaistRing(y - drop, lifts[row])
    return [-0.045, -0.04, 0.04, 0.045].map((side, column) => {
      const point = ring.at(place + side)
      const before = ring.at(place - 0.05)
      const after = ring.at(place + 0.05)
      const outward = facingAt(ring, place, 0.05)
      const isEdge = column === 0 || column === 3
      const along: Point = normalise([after[0] - before[0], 0, after[2] - before[2]])
      return builder.addVertex({
        point: moveAlong(point, outward, isEdge ? -0.03 : 0),
        normal: isEdge ? moveAlong([0, 0, 0], along, Math.sign(side)) : normalise([outward[0], (row - 3) * 0.28, outward[2]]),
        pattern: [place + 3 + side, y],
        openness: isEdge ? 0.6 : 0.95,
      })
    })
  })
  builder.addGrid(rows, true)
}

export function buildBelt(waist: Waist, drop = 0) {
  const builder = createGarmentBuilder()
  buildStrip(builder, waist, { low: -4.85, high: -4.68, offset: 0.155, thickness: 0.04, drop })
  return builder.finish()
}

export function buildBuckle({ createWaistRing }: Waist, drop = 0) {
  const builder = createGarmentBuilder()
  const ring = createWaistRing(-4.765 - drop, 0.18)
  const centre = ring.at(0)
  const halfWidth = 0.135
  const halfHeight = 0.112
  const corner = 0.05
  const tube = 0.02
  const brass: Point = [0.75, 0.48, 0.16]
  const outline: Point[] = []
  for (const [signX, signY, start] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let step = 0; step <= 6; step++) {
      const turn = (start + step / 6) * (Math.PI / 2)
      outline.push([
        centre[0] + signX * (halfWidth - corner) + Math.cos(turn) * corner,
        centre[1] + signY * (halfHeight - corner) + Math.sin(turn) * corner,
        centre[2] + 0.02,
      ])
    }
  }
  outline.push(outline[0])
  const addTube = (path: Point[], radius: number) => {
    const rows = path.map((point, index) => {
      const before = path[index === 0 ? path.length - 2 : index - 1]
      const after = path[index === path.length - 1 ? 1 : index + 1]
      const heading = normalise([after[0] - before[0], after[1] - before[1], after[2] - before[2]])
      const across = normalise(cross(heading, [0, 0, 1]))
      const lift = cross(across, heading)
      return Array.from({ length: 11 }, (_, side) => {
        const turn = (side / 10) * Math.PI * 2
        const outward: Point = normalise(moveAlong([across[0] * Math.cos(turn), across[1] * Math.cos(turn), across[2] * Math.cos(turn)], lift, Math.sin(turn)))
        return builder.addVertex({ point: moveAlong(point, outward, radius), normal: outward, lining: 1, tint: brass })
      })
    })
    builder.addGrid(rows, true)
  }
  addTube(outline, tube)
  const prong: Point[] = Array.from({ length: 6 }, (_, step) => [centre[0] - halfWidth + (step / 5) * halfWidth * 2.06, centre[1], centre[2] + 0.035 + 0.012 * Math.sin((step / 5) * Math.PI)])
  prong.unshift([prong[0][0] - 0.01, centre[1], centre[2]])
  prong.push([prong[prong.length - 1][0] + 0.005, centre[1], centre[2] + 0.01])
  addTube(prong, 0.014)
  return builder.finish()
}
