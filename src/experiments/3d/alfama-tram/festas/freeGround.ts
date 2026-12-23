import { Vector3 } from 'three'
import { routes, spots } from '../neighbourhood'
import type { SpotKind } from '../neighbourhood'

const roomAround: Record<SpotKind, number> = {
  bench: 1.1,
  busker: 2.1,
  cafe: 2.5,
  dance: 2.5,
  doorstep: 0.8,
  fishing: 0.8,
  football: 2,
  grill: 2,
  kiosk: 1.9,
  marketStall: 1.75,
  viewpoint: 1,
  window: 0.3,
}

const WALKING_ROOM = 0.45
const LEVEL_TOLERANCE = 1.2

function distanceToWalk(spot: Vector3, from: Vector3, to: Vector3) {
  const runX = to.x - from.x
  const runZ = to.z - from.z
  const lengthSquared = runX * runX + runZ * runZ || 1
  const share = Math.min(1, Math.max(0, ((spot.x - from.x) * runX + (spot.z - from.z) * runZ) / lengthSquared))
  const height = from.y + (to.y - from.y) * share
  if (Math.abs(height - spot.y) > LEVEL_TOLERANCE) return Infinity
  return Math.hypot(spot.x - from.x - runX * share, spot.z - from.z - runZ * share)
}

export function createGroundKeeper() {
  const taken = spots.map(({ kind, position }) => ({ position, reach: roomAround[kind] ?? 1 }))

  const isFree = (spot: Vector3, reach: number, avoidsRoutes = true) => {
    const isClearOfThings = taken.every(
      ({ position, reach: takenReach }) =>
        Math.abs(position.y - spot.y) > LEVEL_TOLERANCE || Math.hypot(position.x - spot.x, position.z - spot.z) > takenReach + reach
    )
    if (!isClearOfThings || !avoidsRoutes) return isClearOfThings
    return routes.every(({ points, isLoop }) => {
      const stops = isLoop ? [...points, points[0]] : points
      return stops.slice(1).every((stop, index) => distanceToWalk(spot, stops[index], stop) > reach * 0.5 + WALKING_ROOM)
    })
  }

  return {
    claim(candidates: Vector3[], reach: number, avoidsRoutes = true) {
      const found = candidates.find(candidate => isFree(candidate, reach, avoidsRoutes))
      if (found) taken.push({ position: found, reach })
      return found
    },
  }
}
