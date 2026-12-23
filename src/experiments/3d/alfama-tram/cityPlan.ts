import { Matrix4, Vector3 } from 'three'
import { buildCastle } from './castle'
import { buildChapel } from './chapel'
import { buildChurch } from './church'
import { createDistrict, hangLantern } from './district'
import type { District } from './district'
import { buildGarden } from './garden'
import { block, placeAt } from './geometryKit'
import { housePlan } from './housePlan'
import { buildHouse } from './houses'
import { buildLaneWalls } from './laneWalls'
import { createLaundryGeometry } from './laundry'
import { buildLowTown } from './lowTown'
import { buildPassages } from './passages'
import { buildPatios } from './patios'
import { cutPlinth } from './plinthCut'
import { buildStairs } from './stairs'
import { ALLEY, FRONT_LANE, PAVEMENT_EDGE, acrossStreet, streetHeight, upperStreetHeight } from './terrain'
import { buildTerrace } from './terrace'
import { buildTramStreet } from './tramStreet'
import { buildUpperTown } from './upperTown'

const CHAPEL = { x: 33.45, front: 8.5, depth: 6.4 }

function hangAlleyLaundry({ laundryLines }: District) {
  const front = acrossStreet(ALLEY.center, -PAVEMENT_EDGE)
  const base = streetHeight(ALLEY.center)
  const half = ALLEY.width / 2 + 0.05
  for (const [height, inward, drop] of [
    [6.1, 0.7, 1],
    [8.3, 1.7, 1.05],
    [7.2, 3, 0.95],
  ]) {
    const start = new Vector3(ALLEY.center - half, base + height, front.z - inward)
    const end = new Vector3(ALLEY.center + half, base + height, front.z - inward)
    laundryLines.push({ start, end, drop })
  }
}

function dressLane({ parts, laundryLines }: District) {
  const lines: [number, number, number][] = [
    [-9.35, -5.2, 9.9],
    [-34.2, -30.4, 10.1],
  ]
  for (const [from, to, z] of lines) {
    const height = FRONT_LANE.level + 2.75
    parts.add('iron', block(0.07, 3, 0.07, to, FRONT_LANE.level + 1.5, z))
    if (from < -20) parts.add('iron', block(0.07, 3, 0.07, from, FRONT_LANE.level + 1.5, z))
    laundryLines.push({ start: new Vector3(from, height, z), end: new Vector3(to, height, z), drop: 1.05 })
  }
}

function lightUpperStreet(district: District) {
  for (const x of [-38, -24, -10, 8, 20, 34]) hangLantern(district, new Matrix4(), new Vector3(x, upperStreetHeight(x) + 3, -21.15))
}

function stringLaundry({ parts, laundryLines }: District) {
  for (const { start, end } of laundryLines) {
    const middle = start.clone().add(end).multiplyScalar(0.5)
    const turn = Math.atan2(-(end.z - start.z), end.x - start.x)
    parts.add('iron', block(start.distanceTo(end), 0.014, 0.014), {
      frame: placeAt(middle.x, middle.y - 0.03, middle.z, turn),
      color: '#e8e2d4',
    })
  }
}

export function buildCityBlock() {
  const district = createDistrict(1901)
  cutPlinth(district)
  buildLowTown(district)
  buildLaneWalls(district)
  buildStairs(district)
  buildTramStreet(district)
  buildTerrace(district)
  buildUpperTown(district)
  for (const { frame, design } of housePlan) buildHouse(district, frame, design)
  buildChurch(district, 11.2, -12.7)
  buildChapel(district, CHAPEL.x, FRONT_LANE.patioLevel, CHAPEL.front, CHAPEL.depth)
  buildPassages(district)
  buildGarden(district)
  buildPatios(district)
  buildCastle(district)
  hangAlleyLaundry(district)
  dressLane(district)
  lightUpperStreet(district)
  stringLaundry(district)
  return {
    parts: district.parts.build(),
    pieces: district.pieces.build(),
    lanterns: district.lanterns,
    floodlights: district.floodlights,
    laundry: createLaundryGeometry(district.laundryLines, district.flags),
  }
}
