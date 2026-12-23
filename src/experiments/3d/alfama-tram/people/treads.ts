import { stairways } from '../stairways'
import { groundHeight } from '../terrain'

export interface Flight {
  axis: 'x' | 'z'
  lowAt: number
  uphill: number
  run: number
  rise: number
  lowLevel: number
  stepCount: number
  across: [number, number]
}

const ROUNDED_TREADS = 0.6
const BLENDED_TREADS = 2
const APPROACH_REACH = 1.3
const COMMITTED_REACH = 0.45
const LEVEL_REACH = 0.7
const OUTSIDE = 0.06
const TOE_ROOM = 0.6

const flights: Flight[] = stairways.map(({ axis, low, high, across, stepCount }) => ({
  axis,
  lowAt: low.at,
  uphill: Math.sign(high.at - low.at),
  run: Math.abs(high.at - low.at) / stepCount,
  rise: (high.level - low.level) / stepCount,
  lowLevel: low.level,
  stepCount,
  across,
}))

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export const ease = (value: number) => {
  const share = clamp(value, 0, 1)
  return share * share * (3 - 2 * share)
}

export const treadsClimbed = ({ axis, lowAt, uphill, run }: Flight, x: number, z: number) => (((axis === 'x' ? x : z) - lowAt) * uphill) / run

export const treadMiddle = ({ lowAt, uphill, run }: Flight, step: number) => lowAt + (step - 0.5) * run * uphill

export const treadLevel = ({ lowLevel, rise }: Flight, step: number) => lowLevel + rise * step

export const uphillShare = ({ axis, uphill }: Flight, directionX: number, directionZ: number) => (axis === 'x' ? directionX : directionZ) * uphill

function distanceOutside(flight: Flight, x: number, z: number) {
  const climbed = treadsClimbed(flight, x, z)
  return Math.max(0, -climbed, climbed - flight.stepCount) * flight.run
}

export const isBesideStairs = (x: number, z: number, reach: number) =>
  flights.some(flight => {
    const sideways = flight.axis === 'x' ? z : x
    return sideways > flight.across[0] - reach && sideways < flight.across[1] + reach && distanceOutside(flight, x, z) < reach
  })

export function insideShare(flight: Flight, x: number, z: number) {
  const climbed = treadsClimbed(flight, x, z)
  return clamp(Math.min(climbed, flight.stepCount - climbed), 0, 1)
}

export function flightNear(x: number, y: number, z: number): Flight | undefined {
  let nearest: Flight | undefined
  let smallestDistance = APPROACH_REACH
  for (const flight of flights) {
    const sideways = flight.axis === 'x' ? z : x
    if (sideways < flight.across[0] || sideways > flight.across[1]) continue
    const distance = distanceOutside(flight, x, z)
    if (distance >= smallestDistance) continue
    const level = treadLevel(flight, clamp(treadsClimbed(flight, x, z) + 0.5, 0, flight.stepCount))
    if (Math.abs(level - y) > LEVEL_REACH) continue
    nearest = flight
    smallestDistance = distance
  }
  return nearest
}

export function approachShare(flight: Flight, x: number, z: number, directionX: number, directionZ: number) {
  const distance = distanceOutside(flight, x, z)
  if (distance === 0) return 1
  const nearness = 1 - ease((distance - COMMITTED_REACH) / (APPROACH_REACH - COMMITTED_REACH))
  return nearness * ease((Math.abs(uphillShare(flight, directionX, directionZ)) - 0.35) / 0.4)
}

const roundedRamp = (treads: number) => {
  if (treads <= -ROUNDED_TREADS) return 0
  if (treads >= ROUNDED_TREADS) return treads
  return (treads + ROUNDED_TREADS) ** 2 / (4 * ROUNDED_TREADS)
}

const rampSlope = (treads: number) => clamp((treads + ROUNDED_TREADS) / (2 * ROUNDED_TREADS), 0, 1)

export function slopeShare(flight: Flight, x: number, z: number) {
  const climbed = treadsClimbed(flight, x, z) + 0.5
  return rampSlope(climbed) - rampSlope(climbed - flight.stepCount)
}

function unevennessAt({ axis, lowAt, uphill, run, stepCount, lowLevel, rise }: Flight, x: number, z: number, isTop: boolean) {
  const along = isTop ? lowAt + uphill * (run * stepCount + OUTSIDE) : lowAt - uphill * OUTSIDE
  const ground = axis === 'x' ? groundHeight(along, z) : groundHeight(x, along)
  const difference = ground - (isTop ? lowLevel + rise * stepCount : lowLevel)
  return Math.abs(difference) < LEVEL_REACH ? difference : 0
}

export function glideLevel(x: number, z: number, groundLevel: number) {
  const flight = flightNear(x, groundLevel, z)
  if (!flight) return groundLevel
  const climbed = treadsClimbed(flight, x, z) + 0.5
  const { stepCount } = flight
  if (climbed <= -ROUNDED_TREADS || climbed >= stepCount + ROUNDED_TREADS) return groundLevel
  let level = treadLevel(flight, roundedRamp(climbed) - roundedRamp(climbed - stepCount))
  if (climbed < BLENDED_TREADS) level += unevennessAt(flight, x, z, false) * (1 - ease(climbed / BLENDED_TREADS))
  if (climbed > stepCount - BLENDED_TREADS) level += unevennessAt(flight, x, z, true) * (1 - ease((stepCount - climbed) / BLENDED_TREADS))
  return level
}

export function isBetweenSides({ axis, across }: Flight, x: number, z: number, room: number) {
  const sideways = axis === 'x' ? z : x
  return sideways > across[0] + room && sideways < across[1] - room
}

export function keepBetweenSides({ axis, across }: Flight, spot: { x: number; z: number }, room: number, share: number) {
  const sideways = axis === 'x' ? spot.z : spot.x
  const correction = (clamp(sideways, across[0] + room, across[1] - room) - sideways) * share
  if (axis === 'x') spot.z += correction
  else spot.x += correction
}

export function keepOffTreads(flight: Flight, spot: { x: number; z: number }) {
  if (!isBetweenSides(flight, spot.x, spot.z, 0)) return
  const { axis, lowAt, uphill, run, stepCount } = flight
  const climbed = (((axis === 'x' ? spot.x : spot.z) - lowAt) * uphill) / run
  if (climbed <= -TOE_ROOM || climbed >= stepCount - TOE_ROOM) return
  const kept = climbed < stepCount / 2 ? -TOE_ROOM : stepCount - TOE_ROOM
  const along = lowAt + kept * run * uphill
  if (axis === 'x') spot.x = along
  else spot.z = along
}

export function keepOutOfFlights(spot: { x: number; z: number }, beforeX: number, beforeZ: number) {
  for (const flight of flights) {
    const { axis, lowAt, uphill, run, stepCount } = flight
    if (!isBetweenSides(flight, spot.x, spot.z, 0)) continue
    const climbed = treadsClimbed(flight, spot.x, spot.z)
    const climbedBefore = treadsClimbed(flight, beforeX, beforeZ)
    const isEntering = climbed > 0 && climbed < stepCount && (climbedBefore <= 0 || climbedBefore >= stepCount)
    if (!isEntering) continue
    const along = lowAt + (climbedBefore <= 0 ? 0 : stepCount) * run * uphill
    if (axis === 'x') spot.x = along
    else spot.z = along
  }
}

export function keepBesideFlights(spot: { x: number; z: number }, routeX: number, routeZ: number, room: number, approach = 0) {
  for (const flight of flights) {
    const { axis, across, stepCount, run } = flight
    const climbed = treadsClimbed(flight, spot.x, spot.z)
    if (climbed <= -approach / run || climbed >= stepCount + approach / run) continue
    const sideways = axis === 'x' ? spot.z : spot.x
    const routeSideways = axis === 'x' ? routeZ : routeX
    let kept = sideways
    if (routeSideways <= across[0]) kept = Math.min(sideways, Math.max(routeSideways, across[0] - room))
    else if (routeSideways >= across[1]) kept = Math.max(sideways, Math.min(routeSideways, across[1] + room))
    if (sideways <= across[0] - room || sideways >= across[1] + room) continue
    if (axis === 'x') spot.z = kept
    else spot.x = kept
  }
}
