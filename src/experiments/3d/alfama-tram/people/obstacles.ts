import { squareObstacles } from '../festas/squarePlan'
import { GARLAND_POSTS, QUAY, RIVERSIDE_ROAD, SQUARE, spots } from '../neighbourhood'
import type { Spot, SpotKind } from '../neighbourhood'
import { quayObstacles } from '../riverside/quayPlan'

export interface Obstacle {
  x: number
  y: number
  z: number
  reach: number
  passableSide?: 1 | -1
}

type LocalCircle = readonly [x: number, z: number, reach: number]

const FOOTPRINTS: Record<SpotKind, readonly LocalCircle[]> = {
  bench: [[0, 0, 0.75]],
  busker: [[0, 0, 1.5]],
  cafe: [[-1.3, 0, 1.15], [1.3, 0, 1.15]],
  dance: [[0, 0, 1.75]],
  doorstep: [[0, 0, 0.35]],
  fishing: [[0, 0, 0.6]],
  football: [[0, 0, 0.01]],
  grill: [[-0.6, 0, 0.8], [0.6, 0, 0.8]],
  kiosk: [[0, 0, 1.45]],
  marketStall: [[-0.75, 0, 0.75], [0, 0, 0.75], [0.75, 0, 0.75]],
  viewpoint: [[0, 0, 0.5]],
  window: [[0, 0, 0.01]],
}

export function toWorld({ position, turn }: Spot, localX: number, localZ: number) {
  const cosine = Math.cos(turn)
  const sine = Math.sin(turn)
  return { x: position.x + localX * cosine + localZ * sine, y: position.y, z: position.z - localX * sine + localZ * cosine }
}

const TIGHT_GAP = 0.95
const NARROWEST_PASSAGE = 0.6
const TOUCHING_OVERLAP = 0.3

function passableSideOf({ y, z, reach }: Obstacle): 1 | -1 | undefined {
  if (Math.abs(y - RIVERSIDE_ROAD.level) > 1) return undefined
  const isTight = (gap: number) => gap >= -reach && gap < reach + TIGHT_GAP
  if (isTight(QUAY.to - z) || isTight(RIVERSIDE_ROAD.from - z)) return -1
  return isTight(z - RIVERSIDE_ROAD.to) ? 1 : undefined
}

const listObstacles = (): Obstacle[] => [
  ...spots.flatMap(spot => (FOOTPRINTS[spot.kind] ?? []).map(([x, z, reach]) => ({ ...toWorld(spot, x, z), reach }))),
  ...GARLAND_POSTS.x.map(x => ({ x, y: SQUARE.level, z: GARLAND_POSTS.z, reach: 0.32 })),
  ...quayObstacles,
  ...squareObstacles,
]

function bridgeGaps(obstacles: Obstacle[]): Obstacle[] {
  return obstacles.flatMap((obstacle, index) =>
    obstacles.slice(index + 1).flatMap(other => {
      const gap = Math.hypot(obstacle.x - other.x, obstacle.z - other.z) - obstacle.reach - other.reach
      if (obstacle.y !== other.y || gap < -TOUCHING_OVERLAP || gap > NARROWEST_PASSAGE) return []
      return [{ x: (obstacle.x + other.x) / 2, y: obstacle.y, z: (obstacle.z + other.z) / 2, reach: Math.min(obstacle.reach, other.reach) }]
    })
  )
}

export function createObstacles(): Obstacle[] {
  const obstacles = listObstacles()
  return [...obstacles, ...bridgeGaps(obstacles)].map(obstacle => ({ ...obstacle, passableSide: passableSideOf(obstacle) }))
}

const isFarAbove = (obstacle: Obstacle, y: number) => Math.abs(obstacle.y - y) > 1

export function stepOutOf(obstacles: Obstacle[], spot: { x: number; z: number }, y: number, breadth: number) {
  for (const obstacle of obstacles) {
    if (isFarAbove(obstacle, y)) continue
    const gapX = spot.x - obstacle.x
    const gapZ = spot.z - obstacle.z
    const gap = Math.hypot(gapX, gapZ)
    const room = obstacle.reach + breadth
    if (gap >= room || gap < 0.001) continue
    spot.x = obstacle.x + (gapX / gap) * room
    spot.z = obstacle.z + (gapZ / gap) * room
  }
}

export function keepAimClear(obstacles: Obstacle[], aim: { x: number; z: number }, y: number, breadth: number, routeX: number, routeZ: number) {
  for (const obstacle of obstacles) {
    if (isFarAbove(obstacle, y)) continue
    const room = obstacle.reach + breadth
    const routeGapX = routeX - obstacle.x
    const routeGapZ = routeZ - obstacle.z
    const clearance = routeGapX * routeGapX + routeGapZ * routeGapZ - room * room
    if (clearance > 0) {
      const strayX = aim.x - routeX
      const strayZ = aim.z - routeZ
      const strayLength = strayX * strayX + strayZ * strayZ
      const approach = routeGapX * strayX + routeGapZ * strayZ
      const reachable = approach * approach - strayLength * clearance
      if (strayLength < 0.0001 || approach >= 0 || reachable <= 0) continue
      const share = (-approach - Math.sqrt(reachable)) / strayLength
      if (share >= 1) continue
      aim.x = routeX + strayX * share
      aim.z = routeZ + strayZ * share
      continue
    }
    const gapX = aim.x - obstacle.x
    const gapZ = aim.z - obstacle.z
    const gap = Math.hypot(gapX, gapZ)
    if (gap >= room || gap < 0.001) continue
    if (obstacle.passableSide) {
      aim.z = obstacle.z + obstacle.passableSide * Math.sqrt(room * room - gapX * gapX)
      continue
    }
    aim.x = obstacle.x + (gapX / gap) * room
    aim.z = obstacle.z + (gapZ / gap) * room
  }
}

export const isClear = (obstacles: Obstacle[], x: number, y: number, z: number, reach: number) =>
  obstacles.every(obstacle => Math.abs(obstacle.y - y) > 1 || Math.hypot(obstacle.x - x, obstacle.z - z) > obstacle.reach + reach)
