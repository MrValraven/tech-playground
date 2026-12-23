import { Matrix4, TorusGeometry, Vector3 } from 'three'
import { buildRailing, hangLantern } from './district'
import type { District } from './district'
import { block, placeAt, wallWithOpenings } from './geometryKit'
import type { Opening } from './geometryKit'
import { loftSections, sampleRange } from './loft'
import {
  FRONT_LANE,
  LANE_FRONT,
  LOW_TOWN,
  PAVEMENT_LIFT,
  PLINTH,
  RETAINING_WALL_Z,
  TERRACE_LEFT,
  TERRACE_LEVEL,
  TERRACE_RIGHT,
  frontLaneHeight,
  streetHeight,
} from './terrain'

const WHITEWASH = '#f3ecdf'
const PARAPET_HEIGHT = 0.8
const STEP_OPENING = { from: -25.2, to: -22.8 }
const UPPER_WALL_LEFT = -27.4
const patioFrom = FRONT_LANE.stairsFrom + FRONT_LANE.stairCount * FRONT_LANE.stairRun

const upperWallTop = (x: number) => streetHeight(x) + PAVEMENT_LIFT + PARAPET_HEIGHT

function buildCoping({ parts }: District, alongs: number[], heightAt: (x: number) => number, back: number, front: number) {
  parts.add(
    'stone',
    loftSections(
      alongs.map(x => [
        new Vector3(x, heightAt(x), back),
        new Vector3(x, heightAt(x) + 0.11, back),
        new Vector3(x, heightAt(x) + 0.11, front),
        new Vector3(x, heightAt(x), front),
        new Vector3(x, heightAt(x), back),
      ])
    )
  )
}

function buildUpperWall(district: District) {
  const { parts } = district
  const bottom = FRONT_LANE.level - 0.4
  const thickness = 0.42
  const front = RETAINING_WALL_Z + 0.2
  const terraceTop = TERRACE_LEVEL + 0.02
  const besideSteps = sampleRange(UPPER_WALL_LEFT, STEP_OPENING.from, 0.5)
  const alongs = sampleRange(STEP_OPENING.to, TERRACE_LEFT, 0.5)
  const outlines: [number, number][][] = [
    [
      [UPPER_WALL_LEFT, bottom],
      [STEP_OPENING.from, bottom],
      ...besideSteps.toReversed().map((x): [number, number] => [x, upperWallTop(x)]),
    ],
    [
      [STEP_OPENING.to, bottom],
      [TERRACE_RIGHT + 0.4, bottom],
      [TERRACE_RIGHT + 0.4, terraceTop],
      [TERRACE_LEFT, terraceTop],
      ...alongs.toReversed().map((x): [number, number] => [x, upperWallTop(x)]),
    ],
  ]
  for (const outline of outlines) {
    parts.add('plaster', wallWithOpenings(outline, [], thickness), { frame: placeAt(0, 0, front), color: WHITEWASH })
  }
  for (const stretch of [besideSteps, alongs]) buildCoping(district, stretch, upperWallTop, front - thickness - 0.06, front + 0.07)
  const terraceLength = TERRACE_RIGHT - TERRACE_LEFT
  parts.add('stone', block(terraceLength, 0.2, thickness + 0.2, TERRACE_LEFT + terraceLength / 2, terraceTop + 0.05, front - thickness / 2))
  for (const x of [-22.5, -9.1, -4.7, -0.3, 4.1, 8.6]) {
    const pilasterTop = upperWallTop(Math.min(x, TERRACE_LEFT)) - 0.02
    parts.add('stone', block(0.55, pilasterTop - bottom, 0.12, x, (pilasterTop + bottom) / 2, front + 0.05))
  }
  const socle = sampleRange(STEP_OPENING.to, TERRACE_RIGHT, FRONT_LANE.stairRun / 2)
  parts.add(
    'stone',
    loftSections(
      socle.map(x => [
        new Vector3(x, frontLaneHeight(x + 0.2) + 0.45, front),
        new Vector3(x, frontLaneHeight(x + 0.2) + 0.45, front + 0.06),
        new Vector3(x, frontLaneHeight(x) - 0.2, front + 0.06),
      ])
    )
  )
  hangLantern(district, new Matrix4(), new Vector3(-0.3, 2.3, front + 0.07))
  hangLantern(district, new Matrix4(), new Vector3(17.1, FRONT_LANE.patioLevel + 2.7, front + 0.02), true)
}

const laneParapets: { from: number; to: number }[] = [
  { from: PLINTH.left, to: -24.6 },
  { from: -22.4, to: -9.6 },
  { from: -7.4, to: FRONT_LANE.stairsFrom },
]

function buildLowerWall(district: District) {
  const { parts } = district
  const back = LANE_FRONT - 0.12
  const front = LANE_FRONT + 0.22
  const thickness = front - back
  const bottom = LOW_TOWN - 0.4
  const laneTop = FRONT_LANE.level + PARAPET_HEIGHT
  const { stairsFrom, patioLevel } = FRONT_LANE
  const archways: Opening[] = [-6.2, -3.9, -1.6].map(x => ({ x, y: LOW_TOWN, width: 1.5, height: 2.5, isArched: true }))
  const outline: [number, number][] = [
    [PLINTH.left, bottom],
    [21.4, bottom],
    [21.4, patioLevel],
    [patioFrom, patioLevel],
    [stairsFrom, FRONT_LANE.level],
    [PLINTH.left, FRONT_LANE.level],
  ]
  parts.add('plaster', wallWithOpenings(outline, archways, thickness), { frame: placeAt(0, 0, front), color: '#f1e2c6' })
  for (const { x } of archways) {
    parts.add('wood', block(1.5, 2.6, 0.06, x, LOW_TOWN + 1.3, back + 0.05), { color: '#24563f' })
    for (const seam of [-0.38, 0, 0.38]) parts.add('wood', block(0.04, 2.6, 0.03, x + seam, LOW_TOWN + 1.3, back + 0.09), { color: '#173a2a' })
  }
  for (const { x, width, height } of archways) {
    parts.add('stone', new TorusGeometry(width / 2 + 0.07, 0.09, 6, 18, Math.PI), { frame: placeAt(x, LOW_TOWN + height - width / 2, front) })
    for (const side of [-1, 1]) {
      parts.add('stone', block(0.18, height - width / 2, 0.14, x + side * (width / 2 + 0.07), LOW_TOWN + (height - width / 2) / 2, front))
    }
  }
  for (const { from, to } of laneParapets) {
    const middle = (from + to) / 2
    parts.add('plaster', block(to - from, PARAPET_HEIGHT, thickness, middle, FRONT_LANE.level + PARAPET_HEIGHT / 2, (back + front) / 2), { color: WHITEWASH })
    parts.add('stone', block(to - from + 0.08, 0.11, thickness + 0.14, middle, laneTop + 0.05, (back + front) / 2))
    for (const x of [from + 0.25, to - 0.25]) parts.add('stone', block(0.42, laneTop - bottom, 0.1, x, (laneTop + bottom) / 2, front + 0.04))
  }
  parts.add('stone', block(6.7, 0.16, 0.16, -4, LOW_TOWN + 3.1, front + 0.04))
  const railZ = LANE_FRONT + 0.05
  buildRailing(district, new Vector3(patioFrom, patioLevel, railZ), new Vector3(21.4, patioLevel, railZ), 1)
}

function layLane({ parts }: District) {
  const pave = (from: number, to: number, height: number) =>
    parts.add('border', block(to - from, 0.5, LANE_FRONT - RETAINING_WALL_Z + 0.9, (from + to) / 2, height - 0.25, (LANE_FRONT + RETAINING_WALL_Z - 0.9) / 2))
  pave(PLINTH.left, FRONT_LANE.stairsFrom, FRONT_LANE.level)
  pave(patioFrom, PLINTH.right, FRONT_LANE.patioLevel)
}

export function buildLaneWalls(district: District) {
  buildUpperWall(district)
  buildLowerWall(district)
  layLane(district)
}
