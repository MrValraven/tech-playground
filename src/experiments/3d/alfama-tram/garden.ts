import { Vector3 } from 'three'
import { BOUGAINVILLEA, GREEN_FOLIAGE, buildRailing, growFoliage, placeFlowerPot } from './district'
import type { District } from './district'
import { block, column, framedPanel, placeAt } from './geometryKit'
import { pickFrom, randomBetween } from './random'
import {
  FRONT_LANE,
  RETAINING_WALL_Z,
  TERRACE_LEVEL,
  TERRACE_RIGHT,
  hillHeight,
  streetHeight,
} from './terrain'
import { growBranch, plantCypress, plantOrangeTree, plantTree } from './trees'

function buildPergola(district: District) {
  const { parts, random } = district
  const from = 15.9
  const to = 21.2
  const height = 2.7
  const rows = [3.3, 6.05]
  const columns = [from, (from + to) / 2, to]
  for (const z of rows) {
    for (const x of columns) {
      parts.add('plaster', column(0.15, 0.17, height, x, TERRACE_LEVEL + height / 2, z, 16), { color: '#fbf6ea' })
      parts.add('stone', block(0.48, 0.16, 0.48, x, TERRACE_LEVEL + 0.08, z))
      parts.add('stone', block(0.44, 0.13, 0.44, x, TERRACE_LEVEL + height + 0.04, z))
    }
    parts.add('wood', block(to - from + 0.8, 0.17, 0.13, (from + to) / 2, TERRACE_LEVEL + height + 0.18, z), { color: '#7a5334' })
  }
  for (let beam = 0; beam < 9; beam++) {
    const x = from - 0.15 + (beam / 8) * (to - from + 0.3)
    parts.add('wood', block(0.09, 0.13, rows[1] - rows[0] + 0.9, x, TERRACE_LEVEL + height + 0.32, (rows[0] + rows[1]) / 2), { color: '#86603d' })
  }
  for (let cluster = 0; cluster < 15; cluster++) {
    const share = cluster / 14
    const center = new Vector3(
      from + share * (to - from) + randomBetween(random, -0.2, 0.2),
      TERRACE_LEVEL + height + 0.5 + randomBetween(random, -0.1, 0.12),
      randomBetween(random, rows[0] + 0.2, rows[1])
    )
    const reach = new Vector3(0.72, 0.32, 0.8)
    growFoliage(district, { center, reach, count: 60, colors: GREEN_FOLIAGE, leafSize: 0.2 })
    growFoliage(district, { center: center.clone().add(new Vector3(0, 0.07, 0)), reach, count: 190, colors: BOUGAINVILLEA, leafSize: 0.135, hollowness: 0.8 })
  }
  for (const x of [from + 0.1, to - 0.1]) {
    growBranch(district, [new Vector3(x + 0.2, TERRACE_LEVEL, 6), new Vector3(x + 0.26, TERRACE_LEVEL + 1.3, 6.1), new Vector3(x + 0.1, TERRACE_LEVEL + 2.9, 5.9)], 0.05)
  }
}

function drapeBougainvillea(district: District) {
  const { random } = district
  const strands = [
    { x: 19.6, length: 2.7, spread: 0.7 },
    { x: 20.6, length: 3.4, spread: 0.75 },
    { x: 18.6, length: 1.5, spread: 0.6 },
    { x: 21.3, length: 2.2, spread: 0.45 },
    { x: -9.3, length: 1.5, spread: 0.5 },
    { x: -8.5, length: 2.2, spread: 0.6 },
    { x: -7.7, length: 1.2, spread: 0.45 },
    { x: 3.7, length: 1.3, spread: 0.45 },
    { x: 4.4, length: 1.7, spread: 0.5 },
  ]
  for (const { x, length, spread } of strands) {
    const top = x > 0 ? TERRACE_LEVEL + 0.35 : streetHeight(x) + 1.1
    const layers = Math.ceil(length / 0.38)
    for (let layer = 0; layer < layers; layer++) {
      const share = layer / layers
      const center = new Vector3(
        x + randomBetween(random, -0.18, 0.18),
        top - share * length,
        RETAINING_WALL_Z + 0.3 + Math.sin(share * Math.PI) * 0.12
      )
      const width = spread * (1 - share * 0.55)
      growFoliage(district, { center, reach: new Vector3(width, 0.32, 0.26), count: 34, colors: GREEN_FOLIAGE, leafSize: 0.18 })
      growFoliage(district, { center, reach: new Vector3(width * 1.05, 0.34, 0.32), count: 110, colors: BOUGAINVILLEA, leafSize: 0.13, hollowness: 0.8 })
    }
  }
}

export function placeBench({ parts }: District, x: number, ground: number, z: number, turn = 0) {
  const frame = placeAt(x, ground, z, turn)
  for (const side of [-0.72, 0.72]) {
    parts.add('iron', block(0.05, 0.44, 0.05, side, 0.22, 0.2), { frame })
    parts.add('iron', block(0.05, 0.92, 0.05, side, 0.46, -0.2), { frame })
    parts.add('iron', block(0.05, 0.05, 0.46, side, 0.42, 0), { frame })
    parts.add('iron', block(0.05, 0.05, 0.44, side, 0.64, 0.01), { frame })
  }
  for (const slatZ of [-0.14, 0, 0.14]) parts.add('wood', block(1.7, 0.045, 0.115, 0, 0.465, slatZ), { frame, color: '#a4391f' })
  for (const slatY of [0.64, 0.78, 0.92]) parts.add('wood', block(1.7, 0.1, 0.04, 0, slatY, -0.18), { frame, color: '#a4391f' })
}

function buildTilePanel({ parts }: District) {
  const width = 5.2
  const height = 2.5
  const frame = placeAt(12.7, FRONT_LANE.patioLevel + 0.95, RETAINING_WALL_Z + 0.22)
  const panel = block(width, height, 0.05, 0, height / 2, 0)
  const { position, normal, uv } = panel.attributes
  for (let vertex = 0; vertex < position.count; vertex++) {
    if (normal.getZ(vertex) > 0.5) uv.setXY(vertex, position.getX(vertex) / width + 0.5, position.getY(vertex) / height)
    else uv.setXY(vertex, 0.5, 0.01)
  }
  parts.add('tilePanel', panel, { frame, hasOwnUvs: true })
  parts.add('stone', framedPanel(width + 0.44, height + 0.44, 0.22, 0.14, 0, -0.22, 0.02), { frame })
  parts.add('stone', block(width + 0.7, 0.1, 0.24, 0, height + 0.28, 0.06), { frame })
}

function hangWallPanels({ parts }: District) {
  for (const x of [-2.5, 1.9, 6.35]) {
    const frame = placeAt(x, streetHeight(x - 1.3) - 0.95, RETAINING_WALL_Z + 0.22)
    parts.add('cobaltRosette', block(2.64, 1.32, 0.04, 0, 0.66, 0), { frame })
    parts.add('stone', framedPanel(2.94, 1.62, 0.15, 0.12, 0, -0.15, 0.01), { frame })
  }
}

export function buildGarden(district: District) {
  hangWallPanels(district)
  plantTree(district, 11.6, TERRACE_LEVEL, 4.6)
  buildPergola(district)
  drapeBougainvillea(district)
  buildTilePanel(district)
  placeBench(district, 17.4, TERRACE_LEVEL, 4.4)
  placeBench(district, 14, TERRACE_LEVEL, 5.9)
  placeBench(district, 12.7, FRONT_LANE.patioLevel, RETAINING_WALL_Z + 0.85)
  plantOrangeTree(district, 9.1, FRONT_LANE.patioLevel, 8.1)
  plantOrangeTree(district, 16.4, FRONT_LANE.patioLevel, 8.1)
  plantOrangeTree(district, -5.4, FRONT_LANE.level, 8)
  for (const x of [17.7, 18.4, 19.2, 20.1, 21.1]) {
    placeFlowerPot(district, placeAt(x, FRONT_LANE.patioLevel, 7.5), new Vector3(), pickFrom(district.random, [BOUGAINVILLEA, ['#f3f0e6', '#ffe27a'], ['#d3272b', '#f07a8c']]))
  }
  plantOrangeTree(district, 16.6, hillHeight(16.6), -15.9)
  plantCypress(district, 20.6, hillHeight(20.6), -13.8, 7.4)
  plantCypress(district, 18.7, hillHeight(18.7), -15.4, 9.4)
  const parapet = new Vector3(TERRACE_RIGHT - 0.2, TERRACE_LEVEL + 0.02, RETAINING_WALL_Z - 0.3)
  buildRailing(district, parapet, new Vector3(parapet.x, parapet.y, 2.2), 0.98)
}
