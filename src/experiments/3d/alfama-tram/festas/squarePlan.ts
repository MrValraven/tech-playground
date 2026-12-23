import { Vector3 } from 'three'
import { housePlan } from '../housePlan'
import { SQUARE, garlandLines } from '../neighbourhood'
import { LANE_FRONT } from '../terrain'
import { createGroundKeeper } from './freeGround'

const POLE_REACH = 0.2

const alongEdge = (from: number, to: number, count: number) =>
  Array.from({ length: count }, (_, index) => from + ((to - from) * index) / (count - 1))

const nearby = (x: number, z: number) =>
  [0, 1, -1, 2, -2, 3, -3].map(offset => new Vector3(x + offset * 0.5, SQUARE.level, z))

const isNearGarland = (spot: Vector3) =>
  garlandLines.some(({ start, end }) =>
    [start, end].some(({ x, y, z }) => Math.hypot(x - spot.x, z - spot.z) < 1 && Math.abs(y - SQUARE.level) < 8)
  )

function planSquare() {
  const { level, left, right, from, to } = SQUARE
  const ground = createGroundKeeper()
  const poleRow = (xs: number[], z: number) =>
    xs.flatMap((x, order) => {
      const spot = ground.claim(nearby(x, z).filter(candidate => !isNearGarland(candidate)), POLE_REACH, false)
      return spot ? [{ spot, order }] : []
    })
  const backPoles = poleRow(alongEdge(left + 0.5, right - 0.5, 4), from + 0.2)
  const frontPoles = poleRow(alongEdge(left + 4.2, right - 4.2, 3), to - 0.35)

  const middle = new Vector3((left + right) / 2, level, to)
  const openFloor = alongEdge(left + 0.8, right - 0.8, 45)
    .flatMap(x => alongEdge(from + 0.6, to - 0.7, 15).map(z => new Vector3(x, level, z)))
    .sort((first, second) => first.distanceTo(middle) - second.distanceTo(middle))
  const wallEnd = Math.min(...housePlan.filter(({ row }) => row === 'square').map(({ frame, design }) => frame.elements[12] - design.width / 2))
  const underTheArches = alongEdge(wallEnd - 0.5, wallEnd - 7, 27).map(x => new Vector3(x, level, LANE_FRONT + 0.62))

  const scooter = ground.claim(openFloor, 0.85)
  const football = ground.claim(openFloor, 0.25)
  const chairs = ground.claim(underTheArches, 0.6)
  const bicycle = ground.claim(underTheArches, 0.9)
  const flowers = [underTheArches, openFloor, openFloor].flatMap(candidates => ground.claim(candidates, 0.5) ?? [])
  return { backPoles, frontPoles, scooter, football, chairs, bicycle, flowers }
}

export const squarePlan = planSquare()

const standingAt = (spots: (Vector3 | undefined)[], reach: number) =>
  spots.flatMap(spot => (spot ? [{ x: spot.x, y: spot.y, z: spot.z, reach }] : []))

const { backPoles, frontPoles, scooter, football, chairs, bicycle, flowers } = squarePlan

export const squareObstacles = [
  ...standingAt([...backPoles, ...frontPoles].map(({ spot }) => spot), POLE_REACH),
  ...standingAt([scooter], 0.8),
  ...standingAt([football], 0.2),
  ...standingAt([chairs, bicycle], 0.6),
  ...standingAt(flowers, 0.45),
]
