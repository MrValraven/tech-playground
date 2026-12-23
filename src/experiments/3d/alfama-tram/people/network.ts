import { DISTRICT_BOUNDS, routes } from '../neighbourhood'
import type { Route, RouteKind } from '../neighbourhood'
import { PAVEMENT_EDGE, PAVEMENT_LIFT, ROAD_HALF_WIDTH, TERRACE_LEFT, TERRACE_RIGHT, groundHeight, streetHeight, trackZ } from '../terrain'

const JOIN_REACH = 2.8
const JOIN_RISE = 0.7
const EDGE_REACH = 2.5
const LEVEL_TOLERANCE = 0.6
const TERRACE_EDGE_REACH = 0.6

export const LANE_WIDTH: Record<RouteKind, number> = { crossing: 1.05, pavement: 0.34, stairs: 0.46, square: 0.95, quay: 0.8, road: 0 }

export interface Door {
  at: number
  path: Path
  arrivesAt: number
}

export interface Path {
  route: Route
  length: number
  distances: number[]
  doors: Door[]
}

export interface PathSpot {
  x: number
  y: number
  z: number
  directionX: number
  directionZ: number
}

const createPath = (route: Route): Path => {
  const points = route.isLoop ? [...route.points, route.points[0]] : route.points
  const distances = [0]
  for (let index = 1; index < points.length; index++) {
    const { x, z } = points[index]
    const before = points[index - 1]
    distances.push(distances[index - 1] + Math.hypot(x - before.x, z - before.z))
  }
  return { route, length: distances[distances.length - 1], distances, doors: [] }
}

export function samplePath({ route, distances, length }: Path, distance: number, spot: PathSpot) {
  const { points, isLoop } = route
  const wrapped = isLoop ? ((distance % length) + length) % length : Math.min(length, Math.max(0, distance))
  let low = 0
  let high = distances.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (distances[middle] <= wrapped) low = middle
    else high = middle
  }
  const from = points[low]
  const to = points[high % points.length]
  const span = distances[high] - distances[low] || 1
  const share = (wrapped - distances[low]) / span
  spot.x = from.x + (to.x - from.x) * share
  spot.y = from.y + (to.y - from.y) * share
  spot.z = from.z + (to.z - from.z) * share
  spot.directionX = (to.x - from.x) / span
  spot.directionZ = (to.z - from.z) / span
}

const createSpot = (): PathSpot => ({ x: 0, y: 0, z: 0, directionX: 1, directionZ: 0 })
const probe = createSpot()

function nearestOn(path: Path, x: number, y: number, z: number) {
  let best = Infinity
  let at = 0
  for (let distance = 0; distance <= path.length; distance += 0.25) {
    samplePath(path, distance, probe)
    if (Math.abs(probe.y - y) > JOIN_RISE) continue
    const gap = Math.hypot(probe.x - x, probe.z - z)
    if (gap < best) {
      best = gap
      at = distance
    }
  }
  return { gap: best, at }
}

export function createNetwork() {
  const paths = routes.filter(({ kind, points }) => kind !== 'road' && points.length > 1).map(createPath)
  const link = (from: Path, at: number, to: Path, arrivesAt: number) => {
    const isKnown = from.doors.some(door => door.path === to && Math.abs(door.at - at) < 1)
    if (!isKnown) from.doors.push({ at, path: to, arrivesAt })
  }
  for (const path of paths) {
    if (path.route.isLoop) continue
    for (const end of [0, path.length]) {
      samplePath(path, end, probe)
      const { x, y, z } = probe
      for (const other of paths) {
        if (other === path) continue
        const { gap, at } = nearestOn(other, x, y, z)
        if (gap > JOIN_REACH) continue
        link(path, end, other, at)
        link(other, at, path, end)
      }
    }
  }
  return paths
}

export function isDistrictEdge(path: Path, distance: number) {
  samplePath(path, distance, probe)
  return probe.x < DISTRICT_BOUNDS.left + EDGE_REACH || probe.x > DISTRICT_BOUNDS.right - EDGE_REACH
}

function isOnTerraceEdge(x: number, z: number) {
  const beyondPavement = z - trackZ(x) - PAVEMENT_EDGE
  return x > TERRACE_LEFT && x < TERRACE_RIGHT && beyondPavement > 0 && beyondPavement < TERRACE_EDGE_REACH
}

export function groundOn(path: Path, distance: number, x: number, z: number) {
  samplePath(path, distance, probe)
  const ground = path.route.kind === 'pavement' && isOnTerraceEdge(x, z) ? streetHeight(x) + PAVEMENT_LIFT : groundHeight(x, z)
  return Math.abs(ground - probe.y) < LEVEL_TOLERANCE ? ground : probe.y
}

export function keepOffRails(spot: { x: number; z: number }, height: number) {
  const lateral = spot.z - trackZ(spot.x)
  const isOnTramStreet = Math.abs(lateral) < PAVEMENT_EDGE + 0.4 && Math.abs(groundHeight(spot.x, spot.z) - height) < 0.4
  if (!isOnTramStreet) return
  const reach = Math.min(PAVEMENT_EDGE - 0.24, Math.max(ROAD_HALF_WIDTH + 0.3, Math.abs(lateral)))
  spot.z = trackZ(spot.x) + Math.sign(lateral) * reach
}

export const isLevelAround = (x: number, y: number, z: number, reach: number) => {
  for (let step = 0; step < 10; step++) {
    const angle = (step / 10) * Math.PI * 2
    if (Math.abs(groundHeight(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach) - y) > 0.06) return false
  }
  return true
}
