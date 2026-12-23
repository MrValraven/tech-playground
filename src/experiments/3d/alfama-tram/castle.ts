import { Vector3 } from 'three'
import type { District } from './district'
import { block, placeAt, wallWithOpenings } from './geometryKit'

import { createRandom, randomBetween } from './random'
import { CASTLE, CASTLE_CLIMB_X, hillsideHeight } from './terrain'
import { plantCypress, plantUmbrellaPine } from './trees'

const SANDSTONE = ['#ece0c9', '#e2d5bb', '#f3e8d3'] as const
const MERLON_SPACING = 1.25
const WALL_THICKNESS = 1
const FOUNDATION = 2.2

interface Tower {
  x: number
  z: number
  width: number
  depth: number
  height: number
}

const { left, right, front, back, level } = CASTLE

const towers: Tower[] = [
  { x: left + 1.5, z: front - 1.3, width: 3.4, depth: 3.2, height: 9 },
  { x: -12.4, z: front - 0.9, width: 2.7, depth: 2.6, height: 7.6 },
  { x: CASTLE_CLIMB_X - 2.9, z: front - 1, width: 2.7, depth: 2.9, height: 9.4 },
  { x: CASTLE_CLIMB_X + 2.9, z: front - 1, width: 2.7, depth: 2.9, height: 9.4 },
  { x: 6.2, z: front - 0.9, width: 2.7, depth: 2.6, height: 7.8 },
  { x: right - 1.6, z: front - 1.3, width: 3.6, depth: 3.3, height: 11.4 },
  { x: left + 1.5, z: back + 1.3, width: 3.4, depth: 3.2, height: 10.4 },
  { x: -7.4, z: back + 1.2, width: 3.1, depth: 2.9, height: 12.2 },
  { x: 4, z: back + 1.2, width: 2.8, depth: 2.8, height: 9 },
  { x: right - 1.6, z: back + 1.3, width: 3.4, depth: 3.2, height: 9.6 },
]

function crenellate({ pieces, random }: District, from: Vector3, to: Vector3) {
  const length = from.distanceTo(to)
  const count = Math.max(2, Math.round(length / MERLON_SPACING))
  const turn = Math.atan2(-(to.z - from.z), to.x - from.x)
  for (let merlon = 0; merlon < count; merlon++) {
    const spot = from.clone().lerp(to, (merlon + 0.5) / count)
    pieces.place('merlon', placeAt(spot.x, spot.y, spot.z, turn), SANDSTONE[Math.floor(random() * SANDSTONE.length)])
  }
}

function buildTower(district: District, { x, z, width, depth, height }: Tower) {
  const { parts } = district
  const top = level + height
  parts.add('ashlar', block(width, height + FOUNDATION, depth, x, level + (height - FOUNDATION) / 2, z), { color: '#efe4cf' })
  parts.add('ashlar', block(width + 0.24, 0.32, depth + 0.24, x, top - 0.1, z), { color: '#ddceb0' })
  parts.add('ashlar', block(width + 0.3, 1.5, depth + 0.3, x, level - 0.5, z), { color: '#d3c4a6' })
  const halfWidth = width / 2 - 0.16
  const halfDepth = depth / 2 - 0.16
  const corner = (side: number, reach: number) => new Vector3(x + side * halfWidth, top + 0.06, z + reach * halfDepth)
  crenellate(district, corner(-1, 1), corner(1, 1))
  crenellate(district, corner(-1, -1), corner(1, -1))
  crenellate(district, corner(-1, -1), corner(-1, 1))
  crenellate(district, corner(1, -1), corner(1, 1))
  parts.add('wood', block(0.5, 1.1, 0.06, x, top - 2.3, z + depth / 2 + 0.01), { color: '#3a2c22' })
  parts.add('ashlar', block(0.8, 0.16, 0.14, x, top - 1.66, z + depth / 2 + 0.03), { color: '#ddceb0' })
}

function buildCurtainWalls(district: District) {
  const { parts } = district
  const height = 5.4
  const top = level + height
  const middleX = (left + right) / 2
  const middleZ = (front + back) / 2
  const paint = { color: '#e9dcc3' }
  const wallAt = (width: number, depth: number, x: number, z: number) => {
    parts.add('ashlar', block(width, height + FOUNDATION, depth, x, level + (height - FOUNDATION) / 2, z), paint)
  }
  const gateHalf = 1.7
  wallAt(CASTLE_CLIMB_X - gateHalf - left, WALL_THICKNESS, (left + CASTLE_CLIMB_X - gateHalf) / 2, front - WALL_THICKNESS / 2)
  wallAt(right - CASTLE_CLIMB_X - gateHalf, WALL_THICKNESS, (right + CASTLE_CLIMB_X + gateHalf) / 2, front - WALL_THICKNESS / 2)
  wallAt(right - left, WALL_THICKNESS, middleX, back + WALL_THICKNESS / 2)
  for (const x of [left + WALL_THICKNESS / 2, right - WALL_THICKNESS / 2]) wallAt(WALL_THICKNESS, front - back, x, middleZ)
  const gate = wallWithOpenings(
    [
      [-gateHalf, 0],
      [gateHalf, 0],
      [gateHalf, height + 0.6],
      [-gateHalf, height + 0.6],
    ],
    [{ x: 0, y: 0, width: 2.1, height: 3.4, isArched: true }],
    WALL_THICKNESS
  )
  parts.add('ashlar', gate, { frame: placeAt(CASTLE_CLIMB_X, level, front), ...paint })
  parts.add('wood', block(2.1, 3.4, 0.12, CASTLE_CLIMB_X, level + 1.7, front - 0.8), { color: '#5a3820' })
  const outline = [front - 0.18, back + 0.18]
  for (const z of outline) crenellate(district, new Vector3(left + 0.4, top + 0.02, z), new Vector3(right - 0.4, top + 0.02, z))
  for (const x of [left + 0.18, right - 0.18]) crenellate(district, new Vector3(x, top + 0.02, back + 0.4), new Vector3(x, top + 0.02, front - 0.4))
  parts.add('stone', block(right - left - 1, 0.1, front - back - 1, middleX, level + 0.02, middleZ), { color: '#d9c49b' })
}

function plantHillside(district: District) {
  const random = createRandom(1108)
  const isClear = (x: number, z: number) => Math.abs(x - CASTLE_CLIMB_X) > 2.6 && (z > front + 1.4 || x < left - 2 || x > right + 2)
  const taken: Vector3[] = []
  let attempts = 0
  while (taken.length < 34 && attempts < 600) {
    attempts++
    const x = randomBetween(random, -42.5, 42.5)
    const z = randomBetween(random, -38.6, -28)
    if (!isClear(x, z) || taken.some(tree => Math.hypot(tree.x - x, tree.z - z) < 2.9)) continue
    taken.push(new Vector3(x, 0, z))
    const ground = hillsideHeight(x, z)
    if (random() < 0.24) plantCypress(district, x, ground - 0.3, z, randomBetween(random, 4.5, 6.5))
    else plantUmbrellaPine(district, x, ground, z, randomBetween(random, 3.4, 5.4))
  }
  plantUmbrellaPine(district, -14.6, level, -36.4, 6.6)
  plantUmbrellaPine(district, 10.4, level, -36.2, 7)
  plantUmbrellaPine(district, -1.4, level, -36.6, 5.8)
}

export function buildCastle(district: District) {
  buildCurtainWalls(district)
  towers.forEach(tower => buildTower(district, tower))
  plantHillside(district)
  const flagTower = towers[7]
  const poleBase = level + flagTower.height
  district.parts.add('wood', block(0.09, 4.6, 0.09, flagTower.x, poleBase + 2.3, flagTower.z), { color: '#efe8d8' })
  district.flags.push(new Vector3(flagTower.x + 0.05, poleBase + 4.5, flagTower.z))
  for (const x of [-20.6, -15, -9.6, 1.6, 8.6, 13, 18.6]) district.floodlights.push(new Vector3(x, level + 0.5, front + 1.7))
  for (const x of [left - 1.8, right + 1.8]) district.floodlights.push(new Vector3(x, level + 0.6, (front + back) / 2))
}
