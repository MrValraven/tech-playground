import { DISTRICT_BOUNDS, QUAY, RIVER, SQUARE, spots } from '../neighbourhood'
import { CABIN_BOAT, ROWING_BOAT, cabinLiveries, rowingLiveries } from './fishingBoats'

export const STAIR = { left: SQUARE.right + 1.6, landing: 0.9, run: 0.34, rise: 0.2, width: 1.35 }
export const STAIR_STEPS = Math.ceil((QUAY.level - RIVER.level + 0.75) / STAIR.rise)
export const stairRight = STAIR.left + STAIR.landing + STAIR_STEPS * STAIR.run
const FENDER_GAP = 0.36
const EDGE_REACH = 3.4
const NUDGES = Array.from({ length: 41 }, (_, index) => (index % 2 === 0 ? 1 : -1) * Math.ceil(index / 2) * 0.4)

const quaySpots = spots.filter(({ position }) => Math.abs(position.z - QUAY.to) < EDGE_REACH && position.y < QUAY.level + 1)
const isAwayFromSpots = (x: number, margin: number) => quaySpots.every(({ position }) => Math.abs(position.x - x) > margin)
const isAwayFromStair = (x: number, margin: number) => x + margin < STAIR.left || x - margin > stairRight

function nudgedClear(x: number, isClear: (candidate: number) => boolean) {
  const nudge = NUDGES.find(offset => isClear(x + offset))
  return nudge === undefined ? null : x + nudge
}

const { left, right } = DISTRICT_BOUNDS
const across = (share: number) => left + (right - left) * share

export interface Mooring {
  model: 'rowingBoat' | 'cabinBoat'
  livery: string
  x: number
  z: number
  halfLength: number
  halfWidth: number
  height: number
  isTurned: boolean
}

const mooringWishes: { share: number; model: Mooring['model']; isTurned: boolean }[] = [
  { share: 0.085, model: 'rowingBoat', isTurned: false },
  { share: 0.19, model: 'cabinBoat', isTurned: true },
  { share: 0.345, model: 'rowingBoat', isTurned: true },
  { share: 0.46, model: 'rowingBoat', isTurned: false },
  { share: 0.74, model: 'cabinBoat', isTurned: false },
  { share: 0.92, model: 'rowingBoat', isTurned: true },
]

export const moorings: Mooring[] = []
for (const { share, model, isTurned } of mooringWishes) {
  const { length, beam, height } = model === 'cabinBoat' ? CABIN_BOAT : ROWING_BOAT
  const halfLength = length / 2
  const x = nudgedClear(
    across(share),
    candidate =>
      candidate - halfLength > left + 0.8 &&
      candidate + halfLength < right - 0.8 &&
      isAwayFromSpots(candidate, halfLength + 0.7) &&
      isAwayFromStair(candidate, halfLength + 0.8) &&
      moorings.every(other => Math.abs(other.x - candidate) > other.halfLength + halfLength + 1.6)
  )
  if (x === null) continue
  const liveries = model === 'cabinBoat' ? cabinLiveries : rowingLiveries
  const used = moorings.filter(mooring => mooring.model === model).length
  moorings.push({
    model,
    livery: liveries[used % liveries.length],
    x,
    z: RIVER.from + FENDER_GAP + beam / 2,
    halfLength,
    halfWidth: beam / 2,
    height,
    isTurned,
  })
}

export const bollardZ = QUAY.to - 0.34
export const mooringBollards = moorings.map(({ x, halfLength }) => [x - halfLength - 0.35, x + halfLength + 0.35] as const)

const LAMP_COUNT = 6
export const lampZ = QUAY.to - 0.5
export const lampXs = Array.from({ length: LAMP_COUNT }, (_, index) => across((index + 0.5) / LAMP_COUNT)).map(
  x =>
    nudgedClear(
      x,
      candidate => isAwayFromSpots(candidate, 1.3) && isAwayFromStair(candidate, 0.3) && mooringBollards.flat().every(bollard => Math.abs(bollard - candidate) > 0.7)
    ) ?? x
)

const isEdgeFree = (x: number, margin: number) =>
  x > left + margin &&
  x < right - margin &&
  isAwayFromSpots(x, margin + 0.6) &&
  isAwayFromStair(x, margin) &&
  lampXs.every(lamp => Math.abs(lamp - x) > margin + 0.3) &&
  mooringBollards.flat().every(bollard => Math.abs(bollard - x) > margin + 0.4)

const clusterWishes = moorings.map(({ x }) => x).concat([across(0.28), across(0.63), across(0.83)])
export const gearClusters: number[] = []
for (const wish of clusterWishes) {
  const x = nudgedClear(wish, candidate => isEdgeFree(candidate, 1.2) && gearClusters.every(other => Math.abs(other - candidate) > 3))
  if (x !== null) gearClusters.push(x)
}

export const lifebuoyXs = [STAIR.left - 0.75, across(0.14), across(0.88)].map(x => nudgedClear(x, candidate => isEdgeFree(candidate, 0.9) && gearClusters.every(gear => Math.abs(gear - candidate) > 1.9)) ?? x)

export const gearZ = QUAY.to - 0.5

export const quayObstacles = [
  ...lampXs.map(x => ({ x, y: QUAY.level, z: lampZ, reach: 0.3 })),
  ...mooringBollards.flat().map(x => ({ x, y: QUAY.level, z: bollardZ, reach: 0.3 })),
  ...lifebuoyXs.map(x => ({ x, y: QUAY.level, z: bollardZ, reach: 0.35 })),
  ...gearClusters.flatMap(x => [-0.8, 0, 0.8].map(aside => ({ x: x + aside, y: QUAY.level, z: gearZ, reach: 0.5 }))),
]
