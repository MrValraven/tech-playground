import { randomBetween } from '../../../alfama-tram/random'
import type { Needle, Spot } from './needle'
import { mixSpots, spotBeside } from './needle'

export type Silks = readonly [string, string, string]

export interface PetalPlan {
  base: Spot
  angle: number
  length: number
  width: number
  silks: Silks
  waist?: number
  notch?: number
  frill?: number
  height?: number
  curl?: number
}

const STITCH_GAP = 0.00048

export function sewPetal(needle: Needle, { base, angle, length, width, silks, waist = 0.18, notch = 0, frill = 0, height = 0.8, curl = 0 }: PetalPlan) {
  const { random, stitch, shade } = needle
  const alongX = Math.cos(angle)
  const alongY = Math.sin(angle)
  const place = (forward: number, sideways: number): Spot => {
    const bent = sideways + curl * forward * forward * length
    return [base[0] + alongX * forward * length - alongY * bent, base[1] + alongY * forward * length + alongX * bent]
  }
  const reachAt = (share: number) => Math.sqrt(1 - share * share * 0.86) * (1 - notch * Math.exp(-share * share * 22)) * (1 + frill * Math.sin(share * 21))
  const count = Math.max(7, Math.round((width * 2) / STITCH_GAP))
  const outline: Spot[] = []
  for (let index = 0; index <= 14; index++) {
    const share = (index / 14) * 2 - 1
    outline.push(place(reachAt(share) * 1.035, share * width * 1.07))
  }
  outline.push(place(0, width * waist), place(0, -width * waist))
  shade(outline, 0.55)
  for (let index = 0; index < count; index++) {
    const share = ((index + 0.5) / count) * 2 - 1
    const reach = reachAt(share) * randomBetween(random, 0.985, 1.015)
    const start = place(0, share * width * waist)
    const bend = place(reach * 0.55, share * width * (0.55 + waist * 0.4))
    const end = place(reach, share * width)
    const firstSplit = randomBetween(random, 0.3, 0.72)
    const secondSplit = randomBetween(random, 0.12, 0.62)
    const heart = mixSpots(start, bend, firstSplit)
    const rim = mixSpots(bend, end, secondSplit)
    stitch(start, heart, silks[0], height * 0.72)
    stitch(heart, bend, silks[1], height * 0.88)
    stitch(bend, rim, silks[1], height)
    stitch(rim, end, silks[2], height * 0.9)
  }
}

export function sewKnots(needle: Needle, center: Spot, radius: number, colors: readonly string[], size = 0.0011) {
  const count = Math.max(3, Math.round((radius / size) ** 2 * 0.62))
  for (let index = count - 1; index >= 0; index--) {
    const distance = Math.sqrt((index + 0.4) / count) * radius
    const color = colors[Math.min(colors.length - 1, Math.floor((distance / radius) * colors.length))]
    needle.knot(spotBeside(center, index * 2.39996, distance), size, color)
  }
}

export interface LeafPlan {
  base: Spot
  angle: number
  length: number
  width: number
  silks: Silks
  curl?: number
}

export function sewLeaf(needle: Needle, { base, angle, length, width, silks, curl = 0 }: LeafPlan) {
  const { random, stitch, shade } = needle
  const alongX = Math.cos(angle)
  const alongY = Math.sin(angle)
  const place = (forward: number, sideways: number): Spot => {
    const bent = sideways + curl * forward * forward * length
    return [base[0] + alongX * forward * length - alongY * bent, base[1] + alongY * forward * length + alongX * bent]
  }
  const breadth = (forward: number) => width * Math.sin(Math.min(1, forward) ** 0.72 * Math.PI) ** 0.85
  const outline = Array.from({ length: 20 }, (_, index) => {
    const isBack = index >= 10
    const forward = isBack ? (19 - index) / 9 : index / 9
    return place(forward, (isBack ? -1 : 1) * breadth(forward) * 1.12)
  })
  shade(outline, 0.5)
  const count = Math.round(length / (STITCH_GAP * 1.05))
  for (const sign of [-1, 1]) {
    for (let index = 0; index < count; index++) {
      const forward = index / count
      const tip = Math.min(1, forward + 0.16)
      const rib = place(forward, 0)
      const edge = place(tip, sign * breadth(tip) * randomBetween(random, 0.96, 1.04))
      const split = randomBetween(random, 0.35, 0.75)
      const middle = mixSpots(rib, edge, split)
      stitch(rib, middle, silks[sign > 0 ? 0 : 1], 0.62)
      stitch(middle, edge, silks[sign > 0 ? 1 : 2], 0.7)
    }
  }
  for (let index = 0; index < 12; index++) stitch(place(index / 12.5, 0), place((index + 1.15) / 12.5, 0), silks[2], 0.95, 0.0009)
}

export function sewStem(needle: Needle, points: readonly Spot[], color: string, width = 0.0011) {
  const spotAt = (share: number): Spot => {
    let spots = [...points]
    while (spots.length > 1) spots = spots.slice(1).map((spot, index) => mixSpots(spots[index], spot, share))
    return spots[0]
  }
  let length = 0
  for (let index = 1; index <= 24; index++) {
    const from = spotAt((index - 1) / 24)
    const to = spotAt(index / 24)
    length += Math.hypot(to[0] - from[0], to[1] - from[1])
  }
  const count = Math.max(4, Math.round(length / 0.0026))
  for (let index = 0; index < count; index++) {
    const from = spotAt(index / count)
    const to = spotAt(Math.min(1, (index + 1.5) / count))
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0])
    needle.stitch(spotBeside(from, angle + Math.PI / 2, width * 0.3), spotBeside(to, angle - Math.PI / 2, width * 0.3), color, 0.7, width)
  }
}
