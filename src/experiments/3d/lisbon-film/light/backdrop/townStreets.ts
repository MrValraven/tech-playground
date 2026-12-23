import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import type { FinishName } from '../../../alfama-tram/finishes'
import { block, column, placeAt } from '../../../alfama-tram/geometryKit'
import type { PartCollector } from '../../../alfama-tram/geometryKit'
import { FRONT_LANE, LANE_FRONT, LOW_TOWN, PAVEMENT_LIFT, RIVER_BED, ROAD_HALF_WIDTH, WIRE_HEIGHT } from '../../../alfama-tram/terrain'
import { EDGE, STREETS_END, bendSlopeAt, townHeight, townX, townZ, trackDepth } from './townPlan'
import type { TownSide } from './townPlan'

type Profile = [depth: number, lift: number][]
export type StreetParts = PartCollector<FinishName>

interface Ribbon {
  side: TownSide
  finish: FinishName
  profile: Profile
  levelDepth: number
  from?: number
  to?: number
  color?: string
  hasGroundUvs?: boolean
}

const POLE_GREEN = '#2f5a48'
const WORN_COBBLES = '#c3c6cf'
const QUAY_STONE = '#d8cbb2'
const FIXED_LEVEL = Number.NaN

function stationsBetween(from: number, to: number) {
  const stations = [from]
  while (stations[stations.length - 1] < to) stations.push(stations[stations.length - 1] + (stations[stations.length - 1] < 60 ? 3 : 7))
  stations[stations.length - 1] = to
  return stations
}

function layRibbon(parts: StreetParts, { side, finish, profile, levelDepth, from = 0, to = STREETS_END, color, hasGroundUvs = false }: Ribbon) {
  const stations = stationsBetween(from, to)
  const positions: number[] = []
  const uvs: number[] = []
  const index: number[] = []
  const acrossLengths = [profile[0][0] * (hasGroundUvs ? 1 : 0)]
  for (let point = 1; point < profile.length; point++) {
    const [[depth, lift], [nextDepth, nextLift]] = [profile[point - 1], profile[point]]
    acrossLengths.push(acrossLengths[point - 1] + Math.hypot(nextDepth - depth, nextLift - lift))
  }
  let travelled = EDGE + from
  stations.forEach((beyond, station) => {
    if (station > 0) travelled += (beyond - stations[station - 1]) * Math.hypot(1, bendSlopeAt(beyond))
    const x = townX(side, beyond)
    const level = Number.isNaN(levelDepth) ? LOW_TOWN : townHeight(townX(side, Math.max(beyond, 0.01)), townZ(beyond, levelDepth))
    profile.forEach(([depth, lift], point) => {
      positions.push(x, level + lift, townZ(beyond, depth))
      uvs.push(side * travelled, acrossLengths[point])
    })
  })
  for (let station = 0; station < stations.length - 1; station++) {
    for (let point = 0; point < profile.length - 1; point++) {
      const corner = station * profile.length + point
      const next = corner + profile.length
      if (side === 1) index.push(corner, corner + 1, next, next, corner + 1, next + 1)
      else index.push(corner, next, corner + 1, corner + 1, next, next + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setIndex(index)
  parts.add(finish, geometry.toNonIndexed(), { hasOwnUvs: true, color })
}

function layTramStreet(parts: StreetParts, side: TownSide) {
  const center = trackDepth(side)
  const lay = (finish: FinishName, profile: Profile, color?: string) =>
    layRibbon(parts, { side, finish, levelDepth: center, color, profile: profile.map(([lateral, lift]) => [center + lateral, lift]) })
  const kerb = ROAD_HALF_WIDTH + 0.02
  const inner = ROAD_HALF_WIDTH + 0.2
  lay('cobbleGround', [[-kerb, 0.03], [kerb, 0.03]], WORN_COBBLES)
  for (const rail of [-0.5, 0.5]) lay('steel', [[rail - 0.055, 0.052], [rail + 0.055, 0.052]])
  lay('stone', [[-inner, PAVEMENT_LIFT], [-kerb, PAVEMENT_LIFT], [-kerb, 0]])
  lay('stone', [[kerb, 0], [kerb, PAVEMENT_LIFT], [inner, PAVEMENT_LIFT]])
  lay('border', [[-inner - 1.3, PAVEMENT_LIFT], [-inner, PAVEMENT_LIFT]])
  lay('border', [[inner, PAVEMENT_LIFT], [inner + 1.3, PAVEMENT_LIFT]])
}

function layUpperStreets(parts: StreetParts, side: TownSide) {
  layRibbon(parts, { side, finish: 'border', levelDepth: -11, hasGroundUvs: true, profile: [[-12.7, 0.01], [-9.1, 0.01]] })
  layRibbon(parts, { side, finish: 'cobbleGround', levelDepth: -19, hasGroundUvs: true, profile: [[-21.6, 0.01], [-16.6, 0.01]] })
  layRibbon(parts, { side, finish: 'border', levelDepth: -19, hasGroundUvs: true, profile: [[-21, 0.025], [-20.05, 0.025]] })
  layRibbon(parts, { side, finish: 'border', levelDepth: -19, hasGroundUvs: true, profile: [[-18.05, 0.025], [-17.2, 0.025]] })
}

function layFrontLane(parts: StreetParts, side: TownSide) {
  const level = side === -1 ? FRONT_LANE.level : FRONT_LANE.patioLevel
  const outer = side === -1 ? LANE_FRONT : 14.6
  layRibbon(parts, { side, finish: 'border', levelDepth: 10, hasGroundUvs: true, profile: [[7.6, 0], [outer, 0]] })
  const back = outer - 0.12
  const front = outer + (side === -1 ? 0.22 : 0.12)
  const fall = LOW_TOWN - level - 0.4
  layRibbon(parts, { side, finish: 'plaster', levelDepth: 10, color: '#f1e2c6', profile: [[back, -0.1], [back, 0.8], [front, 0.8], [front, fall]] })
  layRibbon(parts, { side, finish: 'stone', levelDepth: 10, profile: [[back - 0.07, 0.8], [back - 0.07, 0.91], [front + 0.07, 0.91], [front + 0.07, 0.8]] })
}

function layRiverside(parts: StreetParts, side: TownSide) {
  const to = STREETS_END + 150
  const lay = (finish: FinishName, profile: Profile, color?: string) => layRibbon(parts, { side, finish, levelDepth: FIXED_LEVEL, to, profile, color, hasGroundUvs: true })
  lay('border', [[20.4, 0], [22, 0]])
  lay('cobbleGround', [[22, 0], [26.5, 0]])
  lay('waves', [[26.5, 0], [29.5, 0]])
  lay('stone', [[29.5, 0.02], [30.06, 0.02]])
  for (const depth of [21.9, 26.6]) lay('stone', [[depth - 0.12, 0.025], [depth + 0.12, 0.025]])
  lay('stone', [[30.06, 0.02], [30.06, -0.28], [30, -0.28], [30, RIVER_BED - LOW_TOWN]], QUAY_STONE)
}

function raiseTramPoles(parts: StreetParts, side: TownSide) {
  const center = trackDepth(side)
  const spots = Array.from({ length: 11 }, (_, index) => 9 + index * 15)
  for (const beyond of spots) {
    const x = townX(side, beyond)
    const depth = center + ROAD_HALF_WIDTH + 0.62
    const level = townHeight(x, townZ(beyond, center)) + PAVEMENT_LIFT
    const frame = placeAt(x, level, townZ(beyond, depth))
    const painted = { frame, color: POLE_GREEN }
    parts.add('wood', column(0.05, 0.085, 6, 0, 3, 0, 8), painted)
    parts.add('wood', column(0.13, 0.17, 0.7, 0, 0.35, 0, 8), painted)
    parts.add('wood', block(0.055, 0.055, 3.1, 0, 5.55, -1.45), painted)
  }
  const wire = stationsBetween(0, STREETS_END - 20).map(beyond => {
    const x = townX(side, beyond)
    const z = townZ(beyond, center)
    return new Vector3(x, townHeight(townX(side, Math.max(beyond, 0.01)), z) + WIRE_HEIGHT, z)
  })
  for (let span = 0; span < wire.length - 1; span++) {
    const middle = wire[span].clone().lerp(wire[span + 1], 0.5)
    const run = Math.hypot(wire[span + 1].x - wire[span].x, wire[span + 1].z - wire[span].z)
    const turn = Math.atan2(-(wire[span + 1].z - wire[span].z), wire[span + 1].x - wire[span].x)
    const rise = Math.atan2(wire[span + 1].y - wire[span].y, run)
    parts.add('iron', block(wire[span].distanceTo(wire[span + 1]) + 0.05, 0.03, 0.03).rotateZ(rise), { frame: placeAt(middle.x, middle.y, middle.z, turn), color: '#6b4a35' })
  }
}

export const QUAY_LAMP_SPACING = (EDGE * 2) / 6
export const QUAY_LAMP_DEPTH = 29.5
export const quayLampStations = Array.from({ length: 16 }, (_, index) => (index + 0.5) * QUAY_LAMP_SPACING)

function raiseQuayLamps(parts: StreetParts, side: TownSide) {
  for (const beyond of quayLampStations) {
    const frame = placeAt(townX(side, beyond), LOW_TOWN, townZ(beyond, QUAY_LAMP_DEPTH))
    parts.add('iron', column(0.055, 0.09, 3.6, 0, 1.8, 0, 6), { frame })
    parts.add('iron', column(0.17, 0.22, 0.6, 0, 0.3, 0, 6), { frame })
    parts.add('iron', column(0.03, 0.26, 0.4, 0, 4.4, 0, 6), { frame })
    parts.add('lampGlass', column(0.2, 0.13, 0.5, 0, 3.93, 0, 6), { frame })
  }
}

export function buildTownStreets(parts: StreetParts) {
  for (const side of [-1, 1] as const) {
    layTramStreet(parts, side)
    layUpperStreets(parts, side)
    layFrontLane(parts, side)
    layRiverside(parts, side)
    raiseTramPoles(parts, side)
    raiseQuayLamps(parts, side)
  }
}
