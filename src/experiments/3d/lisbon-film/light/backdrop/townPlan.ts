import { MathUtils } from 'three'
import {
  FRONT_LANE,
  HILLSIDE_FROM,
  LANE_FRONT,
  LOW_TOWN,
  PLINTH,
  QUAY_EDGE,
  hillHeight,
  hillsideHeight,
  streetHeight,
  trackZ,
  upperStreetHeight,
} from '../../../alfama-tram/terrain'

export type TownSide = -1 | 1

export const EDGE = PLINTH.right
export const BACK_EDGE = PLINTH.back
export const STRAIGHT_LENGTH = 18
export const STREETS_END = 190

export const BEND_SLOPE = 0.42
export const BEND_LENGTH = 62
const LOWEST_TRAM_LEVEL = -2.6

export const sideOf = (x: number): TownSide => (x < 0 ? -1 : 1)
export const beyondEdge = (x: number) => Math.max(0, Math.abs(x) - EDGE)

export function bendAt(beyond: number) {
  const curved = Math.max(0, beyond - STRAIGHT_LENGTH)
  return -BEND_SLOPE * (Math.hypot(curved, BEND_LENGTH) - BEND_LENGTH)
}

export function bendSlopeAt(beyond: number) {
  const curved = Math.max(0, beyond - STRAIGHT_LENGTH)
  return (-BEND_SLOPE * curved) / Math.hypot(curved, BEND_LENGTH)
}

export const townX = (side: TownSide, beyond: number) => side * (EDGE + beyond)
export const townZ = (beyond: number, depth: number) => depth + bendAt(beyond)
export const shoreZ = (x: number) => townZ(beyondEdge(x), QUAY_EDGE)
export const trackDepth = (side: TownSide) => trackZ(side * (EDGE + 4))

export function tramLevel(x: number) {
  const level = streetHeight(x)
  if (x > 0) return level
  const fallen = LOWEST_TRAM_LEVEL - level
  return level + Math.log1p(Math.exp(fallen * 3)) / 3
}

const hillLaneLevel = (x: number) => tramLevel(x) + hillHeight(0) - streetHeight(0)

const LANE_WALL = LANE_FRONT + 0.2
const PATIO_WALL = 14.65
const LANE_BACK = 5.6
const TRAM_HOUSES_BACK = -7
const HILL_HOUSES_BACK = -15

function terraceLevel(x: number, depth: number) {
  const isEast = x > 0
  if (depth > (isEast ? PATIO_WALL : LANE_WALL)) return LOW_TOWN
  if (depth > LANE_BACK) return isEast ? FRONT_LANE.patioLevel : FRONT_LANE.level
  if (depth > TRAM_HOUSES_BACK) return tramLevel(x)
  if (depth > HILL_HOUSES_BACK) return hillLaneLevel(x)
  if (depth > HILLSIDE_FROM) return upperStreetHeight(x)
  return hillsideHeight(x, depth)
}

const rolling = (x: number, z: number) =>
  Math.sin(x * 0.0115 + 1.1) * Math.cos(z * 0.0127 + 0.4) * 0.55 +
  Math.sin(x * 0.0051 - z * 0.0068 + 2.3) * 0.6 +
  Math.sin(x * 0.027 + z * 0.021 + 0.7) * 0.14

function farHeight(x: number, z: number) {
  const inland = shoreZ(x) - z
  const firstSlope = MathUtils.smoothstep(inland, 6, 80) * 7
  const hills = MathUtils.smoothstep(inland, 30, 230) * (19 + 21 * rolling(x, z))
  const uplands = MathUtils.smoothstep(inland, 260, 760) * (20 + 14 * rolling(x * 0.7 + 300, z * 0.7))
  return LOW_TOWN + firstSlope + hills + uplands
}

const distanceFromSet = (x: number, z: number) => Math.hypot(beyondEdge(x), Math.max(0, BACK_EDGE - z))

export function townHeight(x: number, z: number) {
  const depth = z - bendAt(beyondEdge(x))
  if (depth > QUAY_EDGE) return LOW_TOWN
  const farShare = MathUtils.smoothstep(distanceFromSet(x, z), 26, 150)
  const near = farShare < 1 ? terraceLevel(x, depth) : 0
  if (farShare === 0) return near
  const quayShare = MathUtils.smoothstep(depth, 8, 20)
  const far = MathUtils.lerp(farHeight(x, z), LOW_TOWN, quayShare)
  return MathUtils.lerp(near, far, farShare)
}
