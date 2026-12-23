import { QUAY, RIVERSIDE_ROAD } from '../neighbourhood'
import type { Route } from '../neighbourhood'
import { crossing } from '../riverside/crossing'

export const BODY_ROOM = 0.4

const HOLD_ENDS_AT_PHASE = 20.5
const STEP_OFF_SECONDS = 0.5
const LONGEST_CROSSING_SECONDS = 4.9

const middle = (RIVERSIDE_ROAD.from + RIVERSIDE_ROAD.to) / 2

export const isCrossingRoute = ({ kind }: Pick<Route, 'kind'>) => kind === 'crossing'

const isAtRoadLevel = (y: number) => Math.abs(y - RIVERSIDE_ROAD.level) < 1

export const isInRoad = (y: number, z: number, room = BODY_ROOM) =>
  isAtRoadLevel(y) && z > RIVERSIDE_ROAD.from - room && z < RIVERSIDE_ROAD.to + room

export function keepOffRoad(spot: { z: number }, y: number, room = BODY_ROOM) {
  if (!isInRoad(y, spot.z, room)) return
  spot.z = spot.z < middle ? RIVERSIDE_ROAD.from - room : RIVERSIDE_ROAD.to + room
}

export function keepFromWater(spot: { z: number }, y: number, room = BODY_ROOM) {
  if (Math.abs(y - QUAY.level) < 1 && spot.z > QUAY.to - room) spot.z = QUAY.to - room
}

export const kerbSide = (z: number): 1 | -1 => (z < middle ? -1 : 1)

export const kerbLine = (side: 1 | -1, room = BODY_ROOM) => (side < 0 ? RIVERSIDE_ROAD.from - room : RIVERSIDE_ROAD.to + room)

export function secondsToCross(pace: number, standBack = 0) {
  return (RIVERSIDE_ROAD.to - RIVERSIDE_ROAD.from + BODY_ROOM * 2 + standBack) / pace + STEP_OFF_SECONDS
}

export const canCrossInOneHold = (pace: number) => secondsToCross(pace) < LONGEST_CROSSING_SECONDS

export const canStepOff = (pace: number, standBack: number) =>
  crossing.isTrafficHeld && HOLD_ENDS_AT_PHASE - crossing.phase > secondsToCross(pace, standBack)
