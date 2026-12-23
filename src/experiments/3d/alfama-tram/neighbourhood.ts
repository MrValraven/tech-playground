import { Vector3 } from 'three'
import { doorstepSpots, squareSpots, streetSpots, windowSpots } from './places'
import { alongHillLane, alongTramStreet, alongUpperStreet, throughPoints, upStairs } from './routePaths'
import { FRONT_LANE, LOW_TOWN, PLINTH, QUAY_EDGE, RIVER_BED, RIVER_LEVEL, acrossStreet, streetHeight, upperStreetHeight } from './terrain'

export const DISTRICT_BOUNDS = { ...PLINTH }

export const RIVER = { level: RIVER_LEVEL, bed: RIVER_BED, from: QUAY_EDGE, to: PLINTH.front }
export const QUAY = { level: LOW_TOWN, from: 26.5, to: QUAY_EDGE }
export const RIVERSIDE_ROAD = { level: LOW_TOWN, from: 22, to: 26.5 }
export const SQUARE = { level: LOW_TOWN, left: -14, right: 10, from: 14.8, to: 22 }

export type RouteKind = 'pavement' | 'stairs' | 'square' | 'quay' | 'road' | 'crossing'

export interface Route {
  name: string
  kind: RouteKind
  points: Vector3[]
  isLoop: boolean
}

export type SpotKind =
  | 'bench'
  | 'busker'
  | 'cafe'
  | 'dance'
  | 'doorstep'
  | 'fishing'
  | 'football'
  | 'grill'
  | 'kiosk'
  | 'marketStall'
  | 'viewpoint'
  | 'window'

export interface Spot {
  kind: SpotKind
  position: Vector3
  turn: number
}

export interface GarlandLine {
  start: Vector3
  end: Vector3
}

const level = (height: number, corners: [number, number][]) => corners.map(([x, z]) => new Vector3(x, height, z))
const { level: laneLevel, patioLevel } = FRONT_LANE
const crossingX = (SQUARE.left + SQUARE.right) / 2
const QUAY_PATH_Z = 28.5

export const routes: Route[] = [
  { name: 'tramStreetHouses', kind: 'pavement', points: alongTramStreet(-3), isLoop: false },
  { name: 'tramStreetWall', kind: 'pavement', points: alongTramStreet(3.28), isLoop: false },
  { name: 'square', kind: 'square', points: level(LOW_TOWN, [[-13.2, 17.8], [9.3, 17.8], [9.3, 21.6], [-13.2, 21.6]]), isLoop: true },
  { name: 'riverfrontWest', kind: 'pavement', points: level(LOW_TOWN, [[-43, 21.4], [-13.4, 21.4]]), isLoop: false },
  { name: 'riverfrontEast', kind: 'pavement', points: level(LOW_TOWN, [[9.4, 21.4], [43, 21.4]]), isLoop: false },
  { name: 'quay', kind: 'quay', points: level(QUAY.level, [[-43, QUAY_PATH_Z], [43, QUAY_PATH_Z]]), isLoop: false },
  { name: 'riversideCrossing', kind: 'crossing', points: level(LOW_TOWN, [[crossingX, 21.6], [crossingX, QUAY_PATH_Z]]), isLoop: false },
  { name: 'riversideRoadEast', kind: 'road', points: level(RIVERSIDE_ROAD.level, [[-44, 25.3], [44, 25.3]]), isLoop: false },
  { name: 'riversideRoadWest', kind: 'road', points: level(RIVERSIDE_ROAD.level, [[44, 23.2], [-44, 23.2]]), isLoop: false },
  { name: 'lowerLane', kind: 'pavement', points: level(laneLevel, [[-43, 11.3], [-4.7, 11.3]]), isLoop: false },
  { name: 'laneStairs', kind: 'stairs', points: throughPoints([-4.9, laneLevel, 10], upStairs('laneStairs', 0.6), [8, patioLevel, 10]), isLoop: false },
  { name: 'patio', kind: 'pavement', points: level(patioLevel, [[8, 10.4], [21.8, 10.4], [22.6, 11.2], [43, 11.2]]), isLoop: false },
  { name: 'squareStairWest', kind: 'stairs', points: throughPoints([-16.6, LOW_TOWN, 20], upStairs('squareStairFoot', 0.35), [-16.6, -5.7, 13.6], upStairs('squareStairWest'), [-23.4, laneLevel, 13.4], [-23.4, laneLevel, 11.5]), isLoop: false },
  { name: 'squareStairEast', kind: 'stairs', points: throughPoints([-15.4, LOW_TOWN, 20], upStairs('squareStairFoot', 0.65), [-15.4, -5.7, 13.6], upStairs('squareStairEast'), [-8.6, laneLevel, 13.4], [-8.6, laneLevel, 11.5]), isLoop: false },
  { name: 'eastBeco', kind: 'stairs', points: throughPoints([11.3, LOW_TOWN, 21.2], upStairs('eastBecoFoot'), [11.3, -4.2, 13.5], upStairs('eastBecoTop'), [21.9, patioLevel, 13.4], [22.4, patioLevel, 11.4]), isLoop: false },
  { name: 'westSteps', kind: 'stairs', points: throughPoints([-24, laneLevel, 11], upStairs('westSteps'), acrossStreet(-24, 3.28, 0.14)), isLoop: false },
  { name: 'westAlley', kind: 'stairs', points: throughPoints(acrossStreet(-31, -3, 0.14), upStairs('westAlley')), isLoop: false },
  { name: 'middleAlley', kind: 'stairs', points: throughPoints(acrossStreet(-5, -3, 0.14), upStairs('middleAlley')), isLoop: false },
  { name: 'eastAlley', kind: 'stairs', points: throughPoints(acrossStreet(27, -3, 0.14), upStairs('eastAlley')), isLoop: false },
  { name: 'hillLane', kind: 'pavement', points: alongHillLane(), isLoop: false },
  { name: 'westClimb', kind: 'stairs', points: upStairs('westClimb'), isLoop: false },
  { name: 'middleClimb', kind: 'stairs', points: upStairs('middleClimb'), isLoop: false },
  { name: 'eastClimb', kind: 'stairs', points: upStairs('eastClimb'), isLoop: false },
  { name: 'upperStreet', kind: 'pavement', points: alongUpperStreet(-19), isLoop: false },
  { name: 'castleClimb', kind: 'stairs', points: upStairs('castleClimb'), isLoop: false },
]

export const spots: Spot[] = [...squareSpots, ...streetSpots, ...doorstepSpots, ...windowSpots]

const acrossTramStreet = [-36, -26, -14, -7, 0, 6].map(x => ({
  start: new Vector3(x, streetHeight(x) + 6.6, acrossStreet(x, -3.5).z),
  end: new Vector3(x + 0.6, streetHeight(x) + 6.2, acrossStreet(x, 3.4).z),
}))

export const GARLAND_POSTS = { height: 4.7, z: 21.7, x: [-13.2, -5.4, 2.2, 9.6] }

const overTheSquare = GARLAND_POSTS.x.slice(0, -1).flatMap((x, index) => {
  const height = LOW_TOWN + GARLAND_POSTS.height
  const nextX = GARLAND_POSTS.x[index + 1]
  const post = new Vector3(x, height, GARLAND_POSTS.z)
  const nextPost = new Vector3(nextX, height, GARLAND_POSTS.z)
  return [
    { start: post, end: nextPost },
    { start: new Vector3((x + nextX) / 2, height + 0.4, 14.95), end: nextPost },
    { start: new Vector3((x + nextX) / 2, height + 0.4, 14.95), end: post },
  ]
})

const overTheUpperStreet = [-34, -20, -9, 12, 32].map(x => ({
  start: new Vector3(x, upperStreetHeight(x) + 4.4, -21),
  end: new Vector3(x + 0.8, upperStreetHeight(x) + 4.2, -17.3),
}))

export const garlandLines: GarlandLine[] = [...acrossTramStreet, ...overTheSquare, ...overTheUpperStreet]
