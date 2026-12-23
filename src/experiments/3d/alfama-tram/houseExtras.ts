import { Matrix4, Vector3 } from 'three'
import { BOUGAINVILLEA, GERANIUM, buildRailing, placeFlowerPot } from './district'
import type { District } from './district'
import { DOOR_SIZE, WINDOW_SIZES } from './facade'
import type { HouseDesign, WindowKind } from './facade'
import { block, placeAt, wallWithOpenings, within } from './geometryKit'
import type { PieceName } from './pieces'
import { pickFrom } from './random'
import { buildRoof, roofRise } from './roofs'

export const WALL = 0.3
const WINDOW_LIGHTS = ['Early', 'Early', 'Evening', 'Evening', 'Late', 'Dark'] as const
const SURFACE_DEPTH = new Vector3(1, 1, 0.45)

export function placeWindow(district: District, frame: Matrix4, kind: WindowKind, design: HouseDesign, hasShutters: boolean, isOpen = false) {
  const { pieces, random } = district
  const light = pickFrom(random, WINDOW_LIGHTS)
  pieces.place(`${kind}Surround`, frame)
  if (!isOpen) pieces.place(`${kind}Casement`, frame, '#f3efe4')
  pieces.place(`${kind}Glass${isOpen ? 'Evening' : light}` as PieceName, frame)
  if (hasShutters && kind !== 'attic') pieces.place(`${kind}Shutters`, frame, design.trim)
}

export function placeSurfaceWindow(district: District, wall: Matrix4, kind: WindowKind, design: HouseDesign, x: number, y: number) {
  placeWindow(district, within(wall, placeAt(x, y, 0.1).scale(SURFACE_DEPTH)), kind, design, false)
}

export function placeSurfaceDoor({ pieces, parts }: District, wall: Matrix4, trim: string, x: number, y: number) {
  const doorFrame = within(wall, placeAt(x, y, 0.1).scale(SURFACE_DEPTH))
  pieces.place('doorSurround', doorFrame)
  pieces.place('door', doorFrame, trim)
  parts.add('glassDark', block(DOOR_SIZE.width, 0.5, 0.02, x, y + DOOR_SIZE.height - 0.27, 0.02), { frame: wall })
  parts.add('stone', block(DOOR_SIZE.width + 0.4, 0.14, 0.3, x, y - 0.07, 0.12), { frame: wall })
}

export function buildBalcony(district: District, frame: Matrix4, width: number, x: number, y: number, isDistant = false) {
  const { parts, random } = district
  const reach = 0.62
  parts.add('stone', block(width, 0.12, reach + 0.05, x, y - 0.04, reach / 2), { frame })
  parts.add('stone', block(width + 0.08, 0.05, reach + 0.1, x, y - 0.12, reach / 2), { frame })
  for (const side of [-1, 1]) {
    parts.add('stone', block(0.13, 0.24, 0.34, x + side * (width / 2 - 0.22), y - 0.25, 0.17), { frame })
  }
  const corner = (cornerX: number, cornerZ: number) => new Vector3(cornerX, y + 0.02, cornerZ).applyMatrix4(frame)
  const left = x - width / 2 + 0.05
  const right = x + width / 2 - 0.05
  buildRailing(district, corner(left, reach), corner(right, reach), 0.98, !isDistant)
  buildRailing(district, corner(left, 0.04), corner(left, reach), 0.98, !isDistant)
  buildRailing(district, corner(right, 0.04), corner(right, reach), 0.98, !isDistant)
  const blossoms = random() > 0.35 ? GERANIUM : BOUGAINVILLEA
  const potSpots = random() > 0.25 ? [left + 0.2, right - 0.2] : [left + 0.2]
  for (const potX of potSpots) {
    placeFlowerPot(district, frame, new Vector3(potX, y + 0.02, reach - 0.2), blossoms)
  }
}

export function buildDormer(district: District, frame: Matrix4, design: HouseDesign, roofBase: number) {
  const { parts } = district
  const height = 1.5
  const dormerDepth = 2
  const dormerFrame = within(frame, placeAt(0, roofBase + 0.1, -0.75))
  parts.add(
    'plaster',
    wallWithOpenings(
      [
        [-0.75, 0],
        [0.75, 0],
        [0.75, height],
        [-0.75, height],
      ],
      [{ x: 0, y: 0.36, ...WINDOW_SIZES.attic }],
      WALL
    ),
    { frame: dormerFrame, color: design.wall }
  )
  parts.add('plaster', block(1.5, height, dormerDepth - WALL, 0, height / 2, -WALL - (dormerDepth - WALL) / 2), {
    frame: dormerFrame,
    color: design.side,
  })
  placeWindow(district, within(dormerFrame, placeAt(0, 0.36, 0)), 'attic', design, false)
  const turned = within(dormerFrame, placeAt(0.85, 0, -dormerDepth / 2 + 0.05, Math.PI / 2))
  buildRoof(district, turned, { width: dormerDepth, depth: 1.7, base: height, pitch: 0.42, gableColor: design.wall, isDistant: design.isDistant })
}

export function buildChimney(district: District, frame: Matrix4, x: number, roofBase: number, depth: number, wall: string) {
  const { parts, pieces } = district
  const base = roofBase + roofRise(depth) * 0.55
  const z = -depth * 0.68
  parts.add('plaster', block(0.95, 1.9, 0.5, x, base + 0.95, z), { frame, color: wall })
  parts.add('stone', block(1.1, 0.1, 0.64, x, base + 1.94, z), { frame })
  for (const offset of [-0.25, 0.25]) {
    pieces.place('flowerPot', within(frame, placeAt(x + offset, base + 1.98, z).scale(new Vector3(1.05, 1.9, 1.05))))
  }
}

export function buildAntenna({ parts }: District, frame: Matrix4, x: number, ridge: number, depth: number) {
  const z = -depth * 0.5
  parts.add('iron', block(0.035, 1.7, 0.035, x, ridge + 0.85, z), { frame })
  parts.add('iron', block(1.05, 0.03, 0.03, x, ridge + 1.6, z), { frame })
  for (let element = 0; element < 6; element++) {
    parts.add('iron', block(0.02, 0.02, 0.5 - element * 0.05, x - 0.48 + element * 0.18, ridge + 1.6, z), { frame })
  }
}

export function buildRoofTerrace(district: District, frame: Matrix4, design: HouseDesign, base: number) {
  const { parts, random, laundryLines } = district
  const { width, depth, side, wall, trim } = design
  const parapet = 0.92
  const top = base + parapet
  parts.add('roofFloor', block(width - 0.1, 0.12, depth - 0.1, 0, base - 0.02, -depth / 2), { frame })
  const walls: [number, number, number, number][] = [
    [width, 0.2, 0, -depth + 0.1],
    [0.2, depth, -width / 2 + 0.1, -depth / 2],
    [0.2, depth, width / 2 - 0.1, -depth / 2],
  ]
  const hasRailingFront = random() < 0.6
  if (!hasRailingFront) walls.push([width, 0.2, 0, -0.1])
  for (const [wallWidth, wallDepth, x, z] of walls) {
    parts.add('plaster', block(wallWidth, parapet, wallDepth, x, base + parapet / 2, z), { frame, color: side })
    parts.add('stone', block(wallWidth + 0.08, 0.07, wallDepth + 0.08, x, top + 0.03, z), { frame })
  }
  if (hasRailingFront) {
    const from = new Vector3(-width / 2 + 0.2, base + 0.04, -0.1).applyMatrix4(frame)
    const to = new Vector3(width / 2 - 0.2, base + 0.04, -0.1).applyMatrix4(frame)
    buildRailing(district, from, to, 0.95, false)
  }
  const hutSide = random() > 0.5 ? 1 : -1
  if (depth > 3.6) {
    const hutX = hutSide * (width / 2 - 0.95)
    parts.add('plaster', block(1.6, 2.35, 1.7, hutX, base + 1.17, -depth + 1.05), { frame, color: wall })
    parts.add('roofFloor', block(1.8, 0.12, 1.9, hutX, base + 2.4, -depth + 1.05), { frame })
    parts.add('wood', block(0.8, 1.9, 0.05, hutX, base + 0.97, -depth + 1.92), { frame, color: trim })
    const lineFrom = hutX - hutSide * 1
    const lineTo = -hutSide * (width / 2 - 0.35)
    for (const line of depth > 4.4 ? [-depth + 1, -depth + 2] : [-depth + 1.2]) {
      const height = base + 2
      parts.add('iron', block(0.05, 2, 0.05, lineTo, base + 1, line), { frame })
      parts.add('iron', block(0.05, 2, 0.05, lineFrom, base + 1, line), { frame })
      laundryLines.push({
        start: new Vector3(Math.min(lineFrom, lineTo), height, line).applyMatrix4(frame),
        end: new Vector3(Math.max(lineFrom, lineTo), height, line).applyMatrix4(frame),
        drop: 1,
      })
    }
  }
  const potCount = Math.floor(width / 1.3)
  for (let pot = 0; pot < potCount; pot++) {
    const x = -width / 2 + 0.6 + (pot / Math.max(1, potCount - 1)) * (width - 1.2)
    placeFlowerPot(district, frame, new Vector3(x, base + 0.04, -0.5), random() > 0.5 ? GERANIUM : BOUGAINVILLEA)
  }
}
