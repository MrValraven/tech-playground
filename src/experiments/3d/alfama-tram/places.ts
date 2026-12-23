import { Vector3 } from 'three'
import { doorSpots, openWindowSpots } from './housePlan'
import type { RowName } from './housePlan'
import type { Spot, SpotKind } from './neighbourhood'
import { CASTLE, FRONT_LANE, LOW_TOWN, TERRACE_LEVEL, groundHeight, hillHeight, upperStreetHeight } from './terrain'

const place = (kind: SpotKind, x: number, y: number, z: number, turn = 0): Spot => ({
  kind,
  position: new Vector3(x, y, z),
  turn,
})

export const squareSpots: Spot[] = [
  place('cafe', -11.2, LOW_TOWN, 16.2),
  place('kiosk', -6.4, LOW_TOWN, 16),
  place('busker', -2.8, LOW_TOWN, 15.8),
  place('cafe', 2.4, LOW_TOWN, 16.2),
  place('grill', 7.4, LOW_TOWN, 16),
  place('dance', -1.4, LOW_TOWN, 19.7),
  place('marketStall', -11.4, LOW_TOWN, 20),
  place('marketStall', -8.2, LOW_TOWN, 20),
  place('marketStall', 4, LOW_TOWN, 20),
  place('marketStall', 7, LOW_TOWN, 20),
]

export const streetSpots: Spot[] = [
  place('fishing', -34, LOW_TOWN, 29.6),
  place('fishing', -22, LOW_TOWN, 29.6),
  place('fishing', 25, LOW_TOWN, 29.6),
  place('fishing', 29, LOW_TOWN, 29.6),
  ...[-29, -11, 9, 20, 36].map(x => place('bench', x, LOW_TOWN, 27.3)),
  place('viewpoint', -2, LOW_TOWN, 29.5),
  place('bench', 17.4, TERRACE_LEVEL, 4.4),
  place('bench', 14, TERRACE_LEVEL, 5.9),
  place('bench', 12.7, FRONT_LANE.patioLevel, 7.75),
  place('viewpoint', 19.6, TERRACE_LEVEL, 6.3),
  place('viewpoint', 13.9, TERRACE_LEVEL, 6.3),
  place('viewpoint', 15, FRONT_LANE.patioLevel, 11.2),
  place('viewpoint', 26, FRONT_LANE.patioLevel, 13.8),
  place('viewpoint', -33, FRONT_LANE.level, 11.3),
  place('viewpoint', -8, CASTLE.level, CASTLE.front + 1),
  place('football', 31.5, FRONT_LANE.patioLevel, 12.6),
  place('viewpoint', -17, hillHeight(-17), -8.2),
  place('viewpoint', -1, upperStreetHeight(-1), -17.7),
]

const DOORSTEP_EVERY: Record<RowName, number> = { tramStreet: 2, hill: 4, upperStreet: 3, lowerLane: 2, riverside: 3, square: 2 }

export const doorstepSpots: Spot[] = doorSpots
  .filter(({ row }, index) => index % DOORSTEP_EVERY[row] === 0)
  .map(({ position, turn }) => ({
    kind: 'doorstep',
    position: position.clone().setY(groundHeight(position.x, position.z) + 0.01),
    turn,
  }))

export const windowSpots: Spot[] = openWindowSpots.map(({ position, turn }) => ({ kind: 'window', position, turn }))
