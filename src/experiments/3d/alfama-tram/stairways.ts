import { MathUtils, Vector3 } from 'three'
import { CASTLE, HOUSE_DEPTH, PAVEMENT_EDGE, PAVEMENT_LIFT, hillHeight, streetHeight, trackZ, upperStreetHeight } from './slopes'

export const LOW_TOWN = -8.2
export const FRONT_LANE = { level: -3.2, patioLevel: 1.6, stairsFrom: -4.4, stairCount: 24, stairRun: 0.5 }
export const RETAINING_WALL_Z = 6.9
export const LANE_FRONT = 12
export const LANDING_LEVEL = -5.7
export const EAST_LANDING_LEVEL = -4.2

interface StairEnd {
  at: number
  level: number
}

export interface Stairway {
  name: string
  axis: 'x' | 'z'
  low: StairEnd
  high: StairEnd
  across: [number, number]
  stepCount: number
}

export interface Landing {
  name: string
  x: [number, number]
  z: [number, number]
  level: number
}

const ALLEY_WIDTH = 2.5
const alleyFootprint = (center: number): [number, number] => [center - ALLEY_WIDTH / 2, center + ALLEY_WIDTH / 2]

const climbToHillLane = (name: string, center: number): Stairway => {
  const foot = trackZ(center) - PAVEMENT_EDGE
  return {
    name,
    axis: 'z',
    low: { at: foot, level: streetHeight(center) + PAVEMENT_LIFT },
    high: { at: foot - HOUSE_DEPTH, level: hillHeight(center) },
    across: alleyFootprint(center),
    stepCount: 14,
  }
}

const climbToUpperStreet = (name: string, center: number): Stairway => {
  const low = hillHeight(center)
  const high = upperStreetHeight(center)
  return {
    name,
    axis: 'z',
    low: { at: -12.2, level: low },
    high: { at: -17.2, level: high },
    across: alleyFootprint(center),
    stepCount: Math.round((high - low) / 0.19),
  }
}

export const ALLEY = { center: -5, width: ALLEY_WIDTH }
export const WEST_ALLEY_X = -31
export const EAST_ALLEY_X = 27
export const MIDDLE_CLIMB_X = 1.7
export const CASTLE_CLIMB_X = -4

const { level: laneLevel, patioLevel, stairsFrom, stairCount, stairRun } = FRONT_LANE

export const stairways: Stairway[] = [
  { name: 'squareStairFoot', axis: 'z', low: { at: 19.1, level: LOW_TOWN }, high: { at: 14.9, level: LANDING_LEVEL }, across: [-18, -14], stepCount: 14 },
  { name: 'squareStairWest', axis: 'x', low: { at: -18, level: LANDING_LEVEL }, high: { at: -22.4, level: laneLevel }, across: [LANE_FRONT, 14.9], stepCount: 14 },
  { name: 'squareStairEast', axis: 'x', low: { at: -14, level: LANDING_LEVEL }, high: { at: -9.6, level: laneLevel }, across: [LANE_FRONT, 14.9], stepCount: 14 },
  { name: 'laneStairs', axis: 'x', low: { at: stairsFrom, level: laneLevel }, high: { at: stairsFrom + stairCount * stairRun, level: patioLevel }, across: [RETAINING_WALL_Z, LANE_FRONT], stepCount: stairCount },
  { name: 'eastBecoFoot', axis: 'z', low: { at: 20.5, level: LOW_TOWN }, high: { at: 14.7, level: EAST_LANDING_LEVEL }, across: [10, 12.6], stepCount: 20 },
  { name: 'eastBecoTop', axis: 'x', low: { at: 12.6, level: EAST_LANDING_LEVEL }, high: { at: 21.4, level: patioLevel }, across: [12.2, 14.7], stepCount: 30 },
  { name: 'westSteps', axis: 'z', low: { at: 10.5, level: laneLevel }, high: { at: 5.9, level: PAVEMENT_LIFT }, across: [-25.2, -22.8], stepCount: 17 },
  climbToHillLane('westAlley', WEST_ALLEY_X),
  climbToHillLane('middleAlley', ALLEY.center),
  climbToHillLane('eastAlley', EAST_ALLEY_X),
  climbToUpperStreet('westClimb', WEST_ALLEY_X),
  climbToUpperStreet('middleClimb', MIDDLE_CLIMB_X),
  climbToUpperStreet('eastClimb', EAST_ALLEY_X),
  { name: 'castleClimb', axis: 'z', low: { at: -21.2, level: upperStreetHeight(CASTLE_CLIMB_X) }, high: { at: CASTLE.front + 0.6, level: CASTLE.level }, across: alleyFootprint(CASTLE_CLIMB_X), stepCount: 40 },
]

export const landings: Landing[] = [
  { name: 'squareStairLanding', x: [-18, -14], z: [LANE_FRONT, 14.9], level: LANDING_LEVEL },
  { name: 'squareStairWestTop', x: [-24.6, -22.4], z: [LANE_FRONT, 14.9], level: laneLevel },
  { name: 'squareStairEastTop', x: [-9.6, -7.4], z: [LANE_FRONT, 14.9], level: laneLevel },
  { name: 'eastBecoLanding', x: [10, 12.6], z: [12.2, 14.7], level: EAST_LANDING_LEVEL },
  { name: 'eastPatio', x: [21.4, 44], z: [LANE_FRONT, 14.6], level: patioLevel },
]

export function stairwayNamed(name: string) {
  const stairway = stairways.find(candidate => candidate.name === name)
  if (!stairway) throw new Error(`Alfama: no stairway is called ${name}.`)
  return stairway
}

const isBetween = (value: number, first: number, second: number) =>
  value >= Math.min(first, second) && value <= Math.max(first, second)

function stairwayHeight({ low, high, stepCount }: Stairway, along: number) {
  const share = (along - low.at) / (high.at - low.at)
  const climbedSteps = MathUtils.clamp(Math.ceil(share * stepCount), 0, stepCount)
  return MathUtils.lerp(low.level, high.level, climbedSteps / stepCount)
}

export function steppedHeight(x: number, z: number) {
  for (const stairway of stairways) {
    const [along, sideways] = stairway.axis === 'x' ? [x, z] : [z, x]
    if (!isBetween(along, stairway.low.at, stairway.high.at) || !isBetween(sideways, ...stairway.across)) continue
    return stairwayHeight(stairway, along)
  }
  const landing = landings.find(({ x: xRange, z: zRange }) => isBetween(x, ...xRange) && isBetween(z, ...zRange))
  return landing?.level
}

export function frontLaneHeight(x: number) {
  return stairwayHeight(stairwayNamed('laneStairs'), x)
}

export function stairPath({ axis, low, high, across, stepCount }: Stairway, acrossShare = 0.5) {
  const sideways = MathUtils.lerp(across[0], across[1], acrossShare)
  return Array.from({ length: stepCount }, (_, step) => {
    const along = MathUtils.lerp(low.at, high.at, (step + 0.5) / stepCount)
    const height = MathUtils.lerp(low.level, high.level, (step + 1) / stepCount)
    return axis === 'x' ? new Vector3(along, height, sideways) : new Vector3(sideways, height, along)
  })
}
