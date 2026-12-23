import { Matrix4, Vector3 } from 'three'
import { hangLantern } from './district'
import type { District } from './district'
import { DOOR_SIZE, WINDOW_SIZES, layOutFacade, storeyLevel } from './facade'
import type { FacadeLayout, HouseDesign } from './facade'
import { block, column, placeAt, wallWithOpenings, within } from './geometryKit'
import {
  WALL,
  buildAntenna,
  buildBalcony,
  buildChimney,
  buildDormer,
  buildRoofTerrace,
  placeSurfaceDoor,
  placeSurfaceWindow,
  placeWindow,
} from './houseExtras'
import { openWindowOf } from './housePlan'
import { buildRoof, roofRise } from './roofs'

const FOUNDATION = 1.7
const SOCLE = 0.55

function buildDoorway({ parts, pieces }: District, frame: Matrix4, { trim }: HouseDesign, doorX: number) {
  pieces.place('doorSurround', within(frame, placeAt(doorX, 0, 0)))
  pieces.place('door', within(frame, placeAt(doorX, 0, 0)), trim)
  parts.add('glassDark', block(DOOR_SIZE.width, 0.5, 0.02, doorX, DOOR_SIZE.height - 0.27, -0.2), { frame })
  parts.add('stone', block(DOOR_SIZE.width + 0.5, FOUNDATION, 0.34, doorX, -FOUNDATION / 2, 0.12), { frame })
  parts.add('wood', block(0.24, 0.3, 0.03, doorX + DOOR_SIZE.width / 2 + 0.34, 1.75, 0.06), { frame, color: '#2456a0' })
}

function buildWalls({ parts }: District, frame: Matrix4, design: HouseDesign, { height, windows, doorX }: FacadeLayout) {
  const { width, depth, tiles, wall, side } = design
  const outline: [number, number][] = [
    [-width / 2, -FOUNDATION],
    [width / 2, -FOUNDATION],
    [width / 2, height],
    [-width / 2, height],
  ]
  const openings = [{ x: doorX, y: 0, ...DOOR_SIZE }, ...windows.map(({ kind, x, y }) => ({ x, y, ...WINDOW_SIZES[kind] }))]
  parts.add(tiles ?? 'plaster', wallWithOpenings(outline, openings, WALL), {
    frame,
    color: tiles ? '#ffffff' : wall,
    hasOwnUvs: true,
  })
  parts.add(
    'plaster',
    block(width - 0.02, height + FOUNDATION, depth - WALL, 0, (height - FOUNDATION) / 2, -WALL - (depth - WALL) / 2),
    { frame, color: side }
  )
}

function trimFacade(district: District, frame: Matrix4, { width, floors }: HouseDesign, { height, doorX }: FacadeLayout) {
  const { parts, random } = district
  floors.forEach((_, index) => {
    parts.add('stone', block(width, 0.13, 0.08, 0, storeyLevel(index) - 0.2, 0.03), { frame })
  })
  for (const edge of [-1, 1]) {
    parts.add('stone', block(0.3, height + FOUNDATION, 0.07, edge * (width / 2 - 0.15), (height - FOUNDATION) / 2, 0.035), { frame })
    const socleFrom = edge === -1 ? -width / 2 : doorX + DOOR_SIZE.width / 2 + 0.17
    const socleTo = edge === -1 ? doorX - DOOR_SIZE.width / 2 - 0.17 : width / 2
    if (socleTo - socleFrom > 0.05) {
      parts.add('stone', block(socleTo - socleFrom, SOCLE + FOUNDATION, 0.1, (socleFrom + socleTo) / 2, (SOCLE - FOUNDATION) / 2, 0.05), { frame })
    }
  }
  parts.add('stone', block(width + 0.06, 0.16, 0.24, 0, height - 0.06, 0.1), { frame })
  parts.add('stone', block(width + 0.1, 0.13, 0.42, 0, height + 0.08, 0.16), { frame })
  if (random() > 0.4) {
    parts.add('copper', column(0.05, 0.05, height, width / 2 - 0.02, height / 2, 0.12, 8), { frame, color: '#b8c4b8' })
  }
}

function addPlainWalls(district: District, frame: Matrix4, design: HouseDesign) {
  const { width, depth, floors, trim, rearDoorLevel, sideWindowFloors = 0, rightWindowFloors = 0 } = design
  const rear = within(frame, placeAt(0, 0, -depth, Math.PI))
  const left = within(frame, placeAt(-width / 2 + 0.01, 0, -depth / 2, -Math.PI / 2))
  const right = within(frame, placeAt(width / 2 - 0.01, 0, -depth / 2, Math.PI / 2))
  if (rearDoorLevel !== undefined) placeSurfaceDoor(district, rear, trim, -width * 0.24, rearDoorLevel + 0.1)
  floors.forEach((_, index) => {
    const sill = storeyLevel(index) + 0.82
    for (const share of width > 3.6 ? [-0.26, 0.26] : [0.2]) {
      const isBlockedByDoor = rearDoorLevel !== undefined && share < 0 && sill < rearDoorLevel + 3.1
      const isUnderStreet = rearDoorLevel !== undefined && sill < rearDoorLevel + 0.5
      if (!isBlockedByDoor && !isUnderStreet) placeSurfaceWindow(district, rear, 'sash', design, width * share, sill)
    }
    if (index >= floors.length - sideWindowFloors) placeSurfaceWindow(district, left, 'attic', design, -0.7, storeyLevel(index) + 1.2)
    if (index >= floors.length - rightWindowFloors) placeSurfaceWindow(district, right, 'attic', design, 0.6, storeyLevel(index) + 1.2)
  })
}

function hangFacadeLaundry({ parts, laundryLines }: District, frame: Matrix4, { width, floors }: HouseDesign) {
  const topFloor = floors.length - 1
  if (topFloor < 0 || floors[topFloor] === 'balconies' || floors[topFloor] === 'longBalcony') return
  const lineHeight = storeyLevel(topFloor) + 0.42
  for (const reach of [0.44, 0.74]) {
    laundryLines.push({
      start: new Vector3(-width / 2 + 0.7, lineHeight, reach).applyMatrix4(frame),
      end: new Vector3(width / 2 - 0.7, lineHeight, reach).applyMatrix4(frame),
      drop: 0.95,
    })
  }
  for (const bracketX of [-width / 2 + 0.7, 0, width / 2 - 0.7]) {
    parts.add('iron', block(0.03, 0.03, 0.8, bracketX, lineHeight, 0.4), { frame })
  }
}

function coverHouse(district: District, frame: Matrix4, design: HouseDesign, height: number) {
  const { width, depth, side, roof, isDistant, chimneyShare } = design
  if (roof === 'terrace') {
    buildRoofTerrace(district, frame, design, height + 0.16)
    return
  }
  const roofBase = height + 0.33
  buildRoof(district, frame, {
    width: width + 0.04,
    depth,
    base: roofBase,
    gableColor: side,
    isHipped: roof === 'hip',
    isDistant,
    clearing: design.hasDormer ? { from: -0.85, to: 0.85, reach: depth * 0.42 } : undefined,
  })
  if (design.hasDormer) buildDormer(district, frame, design, roofBase)
  if (chimneyShare !== undefined) {
    buildChimney(district, frame, width * chimneyShare, roofBase, depth, side)
    buildAntenna(district, frame, -width * chimneyShare * 0.4, roofBase + roofRise(depth), depth)
  }
}

export function buildHouse(district: District, frame: Matrix4, design: HouseDesign) {
  const layout = layOutFacade(design)
  const { doorX, bayWidth, windows, balconies, height } = layout
  const openWindow = openWindowOf(design)
  buildDoorway(district, frame, design, doorX)
  for (const { kind, x, y, hasShutters } of windows) {
    const isOpen = openWindow !== undefined && openWindow.x === x && openWindow.y === y
    placeWindow(district, within(frame, placeAt(x, y, 0)), kind, design, hasShutters, isOpen)
  }
  for (const { x, y, width } of balconies) buildBalcony(district, frame, width, x, y, design.isDistant)
  buildWalls(district, frame, design, layout)
  trimFacade(district, frame, design, layout)
  if (design.floors.length > 0) addPlainWalls(district, frame, design)
  if (design.hasLaundry) hangFacadeLaundry(district, frame, design)
  coverHouse(district, frame, design, height)
  if (design.hasLantern) {
    const toward = design.doorBay === 0 ? 0.5 : -0.5
    const reach = design.bays === 1 ? design.width / 2 - 0.35 : bayWidth * toward
    hangLantern(district, frame, new Vector3(doorX + reach, 2.75, 0.02))
  }
}
