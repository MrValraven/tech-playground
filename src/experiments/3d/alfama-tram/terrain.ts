import {
  HILLSIDE_FROM,
  HOUSE_DEPTH,
  PAVEMENT_EDGE,
  PAVEMENT_LIFT,
  ROAD_HALF_WIDTH,
  UPPER_STREET,
  hillHeight,
  hillsideHeight,
  streetHeight,
  trackZ,
  upperStreetHeight,
} from './slopes'
import { LANE_FRONT, LOW_TOWN, RETAINING_WALL_Z, frontLaneHeight, steppedHeight } from './stairways'

export * from './slopes'
export { ALLEY, CASTLE_CLIMB_X, EAST_ALLEY_X, FRONT_LANE, LANE_FRONT, LOW_TOWN, RETAINING_WALL_Z, MIDDLE_CLIMB_X, WEST_ALLEY_X, frontLaneHeight, stairPath, stairwayNamed } from './stairways'

export const PLINTH = { left: -44, right: 44, back: -40, front: 40, bottom: -13 }
export const TERRACE_LEFT = 9
export const TERRACE_RIGHT = 22
export const TERRACE_LEVEL = 5.98
export const RIVER_LEVEL = -9.6
export const RIVER_BED = -12.2
export const QUAY_EDGE = 30

function upperTownHeight(x: number, z: number) {
  if (z > UPPER_STREET.to) return hillHeight(x)
  if (z > HILLSIDE_FROM) return upperStreetHeight(x)
  return hillsideHeight(x, z)
}

export function groundHeight(x: number, z: number) {
  if (z > QUAY_EDGE) return RIVER_LEVEL
  const stepped = steppedHeight(x, z)
  if (stepped !== undefined) return stepped
  if (z > LANE_FRONT) return LOW_TOWN
  if (z > RETAINING_WALL_Z) return frontLaneHeight(x)
  const lateral = z - trackZ(x)
  if (lateral > PAVEMENT_EDGE && x > TERRACE_LEFT && x < TERRACE_RIGHT) return TERRACE_LEVEL
  if (lateral < -PAVEMENT_EDGE - HOUSE_DEPTH) return upperTownHeight(x, z)
  return streetHeight(x) + (Math.abs(lateral) > ROAD_HALF_WIDTH + 0.05 ? PAVEMENT_LIFT : 0)
}
