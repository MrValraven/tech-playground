import { Matrix4, Vector3 } from 'three'
import { facadeHeight, layOutFacade } from './facade'
import type { HouseDesign } from './facade'
import { placeAt } from './geometryKit'
import { BOTTLE_GREEN, CHALK, OXBLOOD, RIVER_BLUE, createHouseDesigner, fillRow } from './houseDesigns'
import type { PlotNeeds } from './houseDesigns'
import { createRandom } from './random'
import {
  ALLEY,
  FRONT_LANE,
  LOW_TOWN,
  PAVEMENT_EDGE,
  PAVEMENT_LIFT,
  acrossStreet,
  facadeTurn,
  hillHeight,
  streetHeight,
  upperStreetHeight,
} from './terrain'

export type RowName = 'tramStreet' | 'hill' | 'upperStreet' | 'lowerLane' | 'riverside' | 'square'

export interface PlacedHouse {
  row: RowName
  frame: Matrix4
  design: HouseDesign
}

const DOOR_STEP = 0.14
const TRAM_ROW_FROM = -21.45

const oldTramRow: (HouseDesign | 'alley')[] = [
  { width: 5.7, depth: 5.5, bays: 2, doorBay: 0, floors: ['balconies', 'windows'], tiles: 'greenLozenge', wall: '#f4efe2', side: '#f1e9da', trim: BOTTLE_GREEN, hasDormer: true, chimneyShare: 0.36, sideWindowFloors: 1 },
  { width: 4.5, depth: 5.5, bays: 2, doorBay: 1, floors: ['balconies', 'shutters', 'windows'], wall: '#e9a93f', side: '#edd9b4', trim: BOTTLE_GREEN, hasLaundry: true, hasLantern: true },
  { width: 5.2, depth: 5.5, bays: 2, doorBay: 1, floors: ['longBalcony', 'windows', 'windows'], tiles: 'cobaltRosette', wall: '#f4efe2', side: '#f3ecdf', trim: BOTTLE_GREEN, chimneyShare: -0.3, openWindow: 4 },
  'alley',
  { width: 4.7, depth: 5.5, bays: 2, doorBay: 0, floors: ['shutters', 'balconies'], wall: '#dd8a7c', side: '#f0ded0', trim: CHALK, hasLantern: true, hasDormer: true, openWindow: 1 },
  { width: 5.8, depth: 5.5, bays: 3, doorBay: 2, floors: ['balconies', 'windows', 'balconies'], tiles: 'diamondPoint', wall: '#f4efe2', side: '#f4ecda', trim: BOTTLE_GREEN, chimneyShare: 0.3, sideWindowFloors: 1 },
  { width: 4.3, depth: 5.5, bays: 2, doorBay: 0, floors: ['shutters', 'windows'], wall: '#f6f1e6', side: '#f3ebdc', trim: BOTTLE_GREEN, hasLaundry: true, hasLantern: true, chimneyShare: 0.28, openWindow: 2 },
  { width: 5.4, depth: 5.5, bays: 2, doorBay: 1, floors: ['longBalcony', 'balconies'], tiles: 'crimsonLeaf', wall: '#f4efe2', side: '#efe2cb', trim: OXBLOOD, hasDormer: true },
  { width: 5.3, depth: 5.5, bays: 2, doorBay: 1, floors: ['balconies', 'shutters', 'windows'], tiles: 'linkedRings', wall: '#f4efe2', side: '#f1e8d8', trim: BOTTLE_GREEN, hasLantern: true, chimneyShare: -0.34, sideWindowFloors: 1 },
]

const oldHillRow: { x: number; lift: number; design: HouseDesign }[] = [
  { x: -18.7, lift: 0.6, design: { width: 5.8, depth: 4.7, bays: 3, doorBay: 1, floors: ['windows', 'windows', 'windows'], wall: '#f3d9b0', side: '#f1e2c8', trim: BOTTLE_GREEN, chimneyShare: 0.3, sideWindowFloors: 2, isDistant: true } },
  { x: -13.4, lift: 1.1, design: { width: 4.6, depth: 4.7, bays: 2, doorBay: 0, floors: ['windows', 'shutters', 'windows'], wall: '#c96f55', side: '#ecd3bf', trim: CHALK, hasDormer: true, isDistant: true } },
  { x: -8.2, lift: 1.6, design: { width: 5.6, depth: 4.7, bays: 3, doorBay: 1, floors: ['balconies', 'windows', 'longBalcony'], wall: '#f7f2e8', side: '#f5eee1', trim: BOTTLE_GREEN, chimneyShare: -0.3, isDistant: true } },
  { x: -2.9, lift: 0.4, design: { width: 4.8, depth: 4.7, bays: 2, doorBay: 1, floors: ['windows', 'shutters', 'windows'], wall: '#9fbccb', side: '#dfe6e4', trim: CHALK, hasLaundry: true, isDistant: true } },
]

const oldLaneHouses: { x: number; design: HouseDesign }[] = [
  { x: -18.4, design: { width: 6.6, depth: 3.4, bays: 3, doorBay: 2, floors: [], wall: '#f7f2e8', side: '#f3ebdc', trim: RIVER_BLUE, chimneyShare: -0.3 } },
  { x: -12.2, design: { width: 5.6, depth: 3.4, bays: 2, doorBay: 0, floors: [], wall: '#eec26a', side: '#f0e0bd', trim: BOTTLE_GREEN, hasLantern: true } },
]

const designHouse = createHouseDesigner(1755)
const random = createRandom(1147)

function onTramStreet(center: number, design: HouseDesign): PlacedHouse {
  const { doorX } = layOutFacade(design)
  const front = acrossStreet(center, -PAVEMENT_EDGE)
  const level = streetHeight(center + doorX) + PAVEMENT_LIFT + DOOR_STEP
  return { row: 'tramStreet', frame: placeAt(front.x, level, front.z, facadeTurn(center)), design }
}

function planOldTramRow() {
  let edge = TRAM_ROW_FROM
  return oldTramRow.flatMap(plot => {
    if (plot === 'alley') {
      edge += ALLEY.width
      return []
    }
    const center = edge + plot.width / 2
    edge += plot.width
    return [onTramStreet(center, plot)]
  })
}

interface RowStretch extends Omit<PlotNeeds, 'width' | 'floors' | 'depth'> {
  row: RowName
  stretches: [number, number][]
  front: number
  floors: readonly number[]
  levelAt: (x: number) => number
  depthAt: (from: number, to: number) => number
  rearDoorLevelAt?: (x: number) => number
  narrowest?: number
  widest?: number
}

function planRow({ row, stretches, front, floors, levelAt, depthAt, rearDoorLevelAt, narrowest, widest, ...needs }: RowStretch): PlacedHouse[] {
  let plotIndex = 0
  return stretches.flatMap(([from, to]) =>
    fillRow(random, from, to, narrowest, widest).map(({ center, width }) => {
      const design = designHouse({
        ...needs,
        width,
        depth: depthAt(center - width / 2, center + width / 2),
        floors: floors[plotIndex++ % floors.length],
        rearDoorLevel: rearDoorLevelAt?.(center),
      })
      const { doorX } = layOutFacade(design)
      return { row, frame: placeAt(center, levelAt(center + doorX) + DOOR_STEP, front), design }
    })
  )
}

function planTramRowEnds() {
  const stretches: [number, number][] = [
    [-43.9, -32.3],
    [-29.7, TRAM_ROW_FROM - 0.02],
    [21.97, 25.7],
    [28.3, 43.9],
  ]
  const floors = [2, 3, 2, 2, 3, 2, 3, 2, 3, 1]
  let plotIndex = 0
  return stretches.flatMap(([from, to]) =>
    fillRow(random, from, to).map(({ center, width }) =>
      onTramStreet(center, designHouse({ width, depth: 5.5, floors: floors[plotIndex++ % floors.length], tileShare: 0.5 }))
    )
  )
}

const depthToTramStreet = (front: number) => (from: number, to: number) => {
  const edges = [from, (from + to) / 2, to].map(x => acrossStreet(x, PAVEMENT_EDGE + 0.1).z)
  return front - Math.max(...edges) - 0.02
}

const LANE_ROW_FRONT = 8.8
const PATIO_ROW_FRONT = 8.2
export const LOW_FRONT = 20.6
export const SQUARE_BACK_FRONT = 14.8
const HILL_FRONT = -12.55
const HILL_ROW_DEPTH = 4.7
const UPPER_FRONT = -21.2

const streetLevelAbove = (base: number) => (x: number) => streetHeight(x) + PAVEMENT_LIFT - base

const drafts: PlacedHouse[] = [
  ...planOldTramRow(),
  ...planTramRowEnds(),
  ...oldHillRow.map(({ x, lift, design }): PlacedHouse => ({ row: 'hill', frame: placeAt(x, hillHeight(x) + lift, HILL_FRONT), design })),
  ...oldLaneHouses.map(({ x, design }): PlacedHouse => ({ row: 'lowerLane', frame: placeAt(x, FRONT_LANE.level + DOOR_STEP, 10.45), design })),
  ...planRow({ row: 'lowerLane', stretches: [[-43.9, -27.3]], front: LANE_ROW_FRONT, floors: [2, 1, 2, 2], levelAt: () => FRONT_LANE.level, depthAt: depthToTramStreet(LANE_ROW_FRONT), rearDoorLevelAt: streetLevelAbove(FRONT_LANE.level), tileShare: 0.25 }),
  ...planRow({ row: 'lowerLane', stretches: [[22.5, 30.2], [36.7, 43.9]], front: PATIO_ROW_FRONT, floors: [2, 3, 3, 2], levelAt: () => FRONT_LANE.patioLevel, depthAt: depthToTramStreet(PATIO_ROW_FRONT), rearDoorLevelAt: streetLevelAbove(FRONT_LANE.patioLevel), tileShare: 0.5, widest: 4.6 }),
  ...planRow({ row: 'riverside', stretches: [[-43.9, -32.4], [-30.2, -19.1]], front: LOW_FRONT, floors: [2, 1, 1, 2, 1, 1], levelAt: () => LOW_TOWN, depthAt: () => 5.3, tileShare: 0.4 }),
  ...planRow({ row: 'riverside', stretches: [[12.8, 43.9]], front: LOW_FRONT, floors: [2, 1, 2, 2, 3, 2, 3], levelAt: () => LOW_TOWN, depthAt: () => 5.9, tileShare: 0.45 }),
  ...planRow({ row: 'square', stretches: [[-0.6, 3.4]], front: SQUARE_BACK_FRONT, floors: [1], levelAt: () => LOW_TOWN, depthAt: () => 2.55, roofs: ['gable'], tileShare: 1, widest: 5 }),
  ...planRow({ row: 'square', stretches: [[3.4, 9.8]], front: SQUARE_BACK_FRONT, floors: [2, 2], levelAt: () => LOW_TOWN, depthAt: () => 2.55, roofs: ['gable'], tileShare: 0.3, widest: 4.4 }),
  ...planRow({ row: 'hill', stretches: [[-43.9, -32.4], [-29.6, -21.8], [22, 25.6], [28.4, 43.9]], front: HILL_FRONT, floors: [3, 2, 3, 2, 3, 2, 3], levelAt: hillHeight, depthAt: () => HILL_ROW_DEPTH, isDistant: true, tileShare: 0.2 }),
  ...planRow({ row: 'upperStreet', stretches: [[-43.9, -5.5], [-2.5, 43.9]], front: UPPER_FRONT, floors: [1, 2, 2, 1, 3, 2, 1, 2, 3, 2, 1], levelAt: upperStreetHeight, depthAt: () => 4.9, isDistant: true, tileShare: 0.18 }),
]

function withUpperStreetDoor({ row, frame, design }: PlacedHouse): PlacedHouse {
  if (row !== 'hill') return { row, frame, design }
  const rearDoorLevel = upperStreetHeight(frame.elements[12]) - frame.elements[13] + 0.05
  const hasRoomForDoor = rearDoorLevel + 2.9 < facadeHeight(design.floors.length)
  return { row, frame, design: { ...design, rearDoorLevel: hasRoomForDoor ? rearDoorLevel : undefined } }
}

const eaveOf = ({ frame, design }: PlacedHouse) => frame.elements[13] + facadeHeight(design.floors.length)

function countFreeSideFloors(house: PlacedHouse, side: 1 | -1) {
  const [x, , z] = [12, 13, 14].map(slot => house.frame.elements[slot])
  const edge = x + (side * house.design.width) / 2
  const neighbour = drafts.find(other => {
    const facingEdge = other.frame.elements[12] - (side * other.design.width) / 2
    return other !== house && other.row === house.row && Math.abs(facingEdge - edge) < 0.6 && Math.abs(other.frame.elements[14] - z) < 2
  })
  const { floors, depth } = house.design
  if (depth < 4) return 0
  if (!neighbour) return floors.length
  return Math.max(0, Math.min(floors.length, Math.floor((eaveOf(house) - eaveOf(neighbour) - 1) / 2.95)))
}

export const housePlan: PlacedHouse[] = drafts.map(withUpperStreetDoor).map((house, index) => ({
  ...house,
  design: { ...house.design, sideWindowFloors: house.design.sideWindowFloors ?? countFreeSideFloors(drafts[index], -1), rightWindowFloors: countFreeSideFloors(drafts[index], 1) },
}))

export interface FacadeSpot {
  row: RowName
  position: Vector3
  turn: number
}

const turnOf = ({ elements }: Matrix4) => Math.atan2(elements[8], elements[10])

export const doorSpots: FacadeSpot[] = housePlan.map(({ row, frame, design }) => ({
  row,
  position: new Vector3(layOutFacade(design).doorX, -DOOR_STEP, 0.42).applyMatrix4(frame),
  turn: turnOf(frame),
}))

export const openWindowSpots: FacadeSpot[] = housePlan.flatMap(({ row, frame, design }) => {
  const window = openWindowOf(design)
  return window ? [{ row, position: new Vector3(window.x, window.y, 0).applyMatrix4(frame), turn: turnOf(frame) }] : []
})

export function openWindowOf(design: HouseDesign) {
  if (design.openWindow === undefined) return undefined
  const sashes = layOutFacade(design).windows.filter(({ kind, y }) => kind === 'sash' && y > 2)
  return sashes[design.openWindow % Math.max(1, sashes.length)]
}

