import { MathUtils } from 'three'
import { facadeHeight } from '../../../alfama-tram/facade'
import { fillRow } from '../../../alfama-tram/houseDesigns'
import { createRandom, pickFrom, randomBetween } from '../../../alfama-tram/random'
import type { RandomSource } from '../../../alfama-tram/random'
import { BACK_EDGE, EDGE, STREETS_END, bendSlopeAt, beyondEdge, shoreZ, sideOf, townHeight, townX, townZ, trackDepth } from './townPlan'
import type { TownSide } from './townPlan'

export interface TownHouse {
  x: number
  y: number
  z: number
  turn: number
  width: number
  depth: number
  height: number
  hip: number
  wall: string
  seed: number
}

const NEAR_WALLS = ['#e6b667', '#e2b3a2', '#f6f1e6', '#d99f82', '#a9bfca', '#f3d9b0', '#ecca86', '#f7f2e8', '#e8bca6', '#bccaaa', '#f1e7d2', '#e6cf9f', '#f4dcd2', '#f3ecdf'] as const
const FAR_WALLS = ['#f3ecdf', '#f0e2c8', '#ead3ba', '#f6f1e6', '#e6c79c', '#e2bda6', '#d9dcd6', '#f1e7d2'] as const

interface Row {
  setback: number
  front: number
  depth: number
  floors: readonly number[]
  from: number
  to: number
}

export const ANNEX_LENGTH = 14.5

const rowsOf = (side: TownSide): Row[] => {
  const tramFront = trackDepth(side) - 3.5
  const lane: Row = side === -1
    ? { setback: 0, front: 8.8, depth: 4.9, floors: [2, 1, 2, 2], from: ANNEX_LENGTH, to: STREETS_END }
    : { setback: 0, front: 8.2, depth: 4.9, floors: [2, 3, 3, 2], from: ANNEX_LENGTH, to: STREETS_END }
  return [
    { setback: 0, front: 20.6, depth: 5.6, floors: [2, 1, 3, 2, 2], from: ANNEX_LENGTH, to: STREETS_END + 90 },
    lane,
    { setback: 0, front: tramFront, depth: 5.5, floors: [2, 3, 2, 3, 3], from: ANNEX_LENGTH, to: STREETS_END },
    { setback: 0.5, front: -12.55, depth: 4.7, floors: [3, 2, 3, 2, 2], from: 0.05, to: STREETS_END },
    { setback: 0.7, front: -21.2, depth: 4.9, floors: [2, 1, 3, 2, 2], from: 0.05, to: STREETS_END },
    { setback: 2.6, front: -31.4, depth: 5.2, floors: [2, 3, 1, 2], from: 1.4, to: STREETS_END },
    { setback: 3, front: -40.8, depth: 5.4, floors: [3, 2, 2, 1], from: 1.4, to: STREETS_END },
  ]
}

function plantRow(random: RandomSource, side: TownSide, { setback, front, depth, floors, from, to }: Row): TownHouse[] {
  const houses: TownHouse[] = []
  let edge = from
  while (edge < to) {
    const stretch = Math.min(randomBetween(random, 13, 30), to - edge)
    if (stretch < 4) break
    const shift = -random() * setback * MathUtils.smoothstep(edge, 4, 40)
    for (const { center, width } of fillRow(random, edge, edge + stretch, 3.8, 6.6)) {
      const slope = bendSlopeAt(center)
      const x = townX(side, center)
      const z = townZ(center, front + shift - random() * setback * 0.3)
      const level = Math.min(...[-0.45, 0, 0.45].map(share => townHeight(townX(side, Math.max(0.1, center + share * width)), z + 0.7)))
      houses.push({
        x,
        y: level + 0.14,
        z,
        turn: -Math.atan(side * slope),
        width: width * Math.hypot(1, slope) + 0.04,
        depth,
        height: facadeHeight(pickFrom(random, floors)) + random() * setback * 0.5,
        hip: random() < 0.28 ? 1 : 0,
        wall: pickFrom(random, NEAR_WALLS),
        seed: random(),
      })
    }
    edge += stretch + (random() < 0.62 ? 2.2 : 3 + setback * 2.6)
  }
  return houses
}

const isOnStreetGrid = (x: number, z: number) => {
  const beyond = beyondEdge(x)
  const depth = z - (shoreZ(x) - 30)
  return beyond > 0 && beyond < STREETS_END + 4 && depth > -49
}

function scatterHills(random: RandomSource): TownHouse[] {
  const houses: TownHouse[] = []
  let z = BACK_EDGE - 9
  while (z > -780) {
    const away = Math.abs(z - BACK_EDGE)
    const size = 1 + MathUtils.smoothstep(away, 60, 520) * 1.5
    const reach = 330 + away * 1.0
    let x = -reach
    while (x < reach) {
      const width = randomBetween(random, 5, 9) * size
      const rowZ = z + (Math.sin(x * 0.031 + z) * 5 + Math.sin(x * 0.083 + z * 0.7) * 2.6 + randomBetween(random, -2.4, 2.4)) * size
      const center = x + width / 2
      x += width + (random() < 0.22 ? randomBetween(random, 3, 13) * size : 0.2)
      const inland = shoreZ(center) - rowZ
      if (inland < 26 || isOnStreetGrid(center, rowZ)) continue
      if (Math.abs(center) < 26 && rowZ > -62) continue
      const distance = Math.hypot(Math.max(0, Math.abs(center) - EDGE), away)
      if (random() < MathUtils.smoothstep(distance, 130, 860) * 0.72) continue
      const depth = randomBetween(random, 5.5, 8) * size
      const turn = Math.sin(center * 0.013 + rowZ * 0.017) * 0.6 + randomBetween(random, -0.22, 0.22)
      houses.push({
        x: center,
        y: townHeight(center, rowZ) + 0.1,
        z: rowZ,
        turn,
        width,
        depth,
        height: facadeHeight(Math.floor(randomBetween(random, 1, 3.6)) + (size > 1.7 && random() < 0.4 ? 2 : 0)),
        hip: random() < 0.4 ? 1 : 0,
        wall: pickFrom(random, distance > 160 ? FAR_WALLS : NEAR_WALLS),
        seed: random(),
      })
    }
    z -= 10.5 * size
  }
  return houses
}

function scatterFlanks(random: RandomSource): TownHouse[] {
  const houses: TownHouse[] = []
  for (let attempt = 0; attempt < 1500; attempt++) {
    const side = random() < 0.5 ? -1 : 1
    const beyond = STREETS_END + 6 + random() ** 1.5 * 620
    const size = 1.1 + MathUtils.smoothstep(beyond, 200, 700) * 1.2
    const x = townX(side, beyond)
    const depth = -(random() ** 0.8) * 260
    const z = townZ(beyond, 21 + depth)
    if (z < BACK_EDGE - 12 && Math.abs(x) < 330) continue
    houses.push({
      x,
      y: townHeight(x, z),
      z,
      turn: -Math.atan(sideOf(x) * bendSlopeAt(beyond)) + randomBetween(random, -0.2, 0.2),
      width: randomBetween(random, 6, 11) * size,
      depth: randomBetween(random, 5.5, 8) * size,
      height: facadeHeight(Math.floor(randomBetween(random, 1, 4.2))),
      hip: random() < 0.4 ? 1 : 0,
      wall: pickFrom(random, FAR_WALLS),
      seed: random(),
    })
  }
  return houses
}

export function planTownHouses() {
  const random = createRandom(1755)
  return {
    streets: ([-1, 1] as const).flatMap(side => rowsOf(side).flatMap(row => plantRow(random, side, row))),
    hills: [...scatterHills(random), ...scatterFlanks(random)],
  }
}
