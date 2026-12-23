import { Matrix4, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { BOUGAINVILLEA, GERANIUM, hangLantern, placeFlowerPot } from './district'
import type { District } from './district'
import { placeBench } from './garden'
import { block, column, framedPanel, latheProfile, placeAt } from './geometryKit'
import { GARLAND_POSTS, spots } from './neighbourhood'
import { FRONT_LANE, LANE_FRONT, LOW_TOWN, hillHeight, trackZ } from './terrain'
import { JACARANDA_VIOLETS, plantOrangeTree, plantTree } from './trees'

function buildFountain({ parts }: District, x: number, ground: number, z: number) {
  const frame = placeAt(x, ground, z)
  parts.add('stone', latheProfile([[1.35, 0], [1.35, 0.16], [1.1, 0.18], [1.05, 0.62], [1.2, 0.7], [1.2, 0.8], [0.98, 0.8], [0.95, 0.4], [0, 0.4]], 8), { frame })
  parts.add('stone', latheProfile([[0.3, 0.4], [0.2, 0.6], [0.17, 1.35], [0.62, 1.55], [0.7, 1.68], [0.6, 1.7], [0.2, 1.6], [0.13, 2.1], [0.2, 2.2], [0, 2.5]], 20), { frame })
  parts.add('water', column(0.97, 0.97, 0.02, 0, 0.68, 0, 24), { frame })
}

function buildWell({ parts }: District, x: number, ground: number, z: number) {
  const frame = placeAt(x, ground, z)
  parts.add('stone', latheProfile([[1.05, 0], [1.05, 0.12], [0.78, 0.14], [0.76, 0.86], [0.88, 0.9], [0.88, 1.02], [0.6, 1.02], [0.58, 0.3], [0, 0.3]], 20), { frame })
  parts.add('water', column(0.59, 0.59, 0.02, 0, 0.55, 0, 20), { frame })
  for (const side of [-0.74, 0.74]) parts.add('iron', block(0.06, 1.3, 0.06, side, 1.65, 0), { frame })
  parts.add('iron', new TorusGeometry(0.74, 0.035, 6, 20, Math.PI).translate(0, 2.3, 0), { frame })
  parts.add('iron', new TorusGeometry(0.15, 0.03, 6, 14).rotateY(Math.PI / 2).translate(0, 2.85, 0), { frame })
  parts.add('iron', block(0.02, 1.5, 0.02, 0.15, 2.1, 0), { frame })
  parts.add('copper', column(0.17, 0.12, 0.3, 0.15, 1.25, 0, 12), { frame, color: '#c08a5a' })
}

function buildWallFountain({ parts }: District, x: number, ground: number, z: number) {
  const width = 3.3
  const height = 1.75
  const frame = placeAt(x, ground, z)
  const panel = block(width, height, 0.05, 0, height / 2 + 0.75, 0)
  const { position, normal, uv } = panel.attributes
  for (let vertex = 0; vertex < position.count; vertex++) {
    const isFront = normal.getZ(vertex) > 0.5
    uv.setXY(vertex, isFront ? position.getX(vertex) / width + 0.5 : 0.5, isFront ? (position.getY(vertex) - 0.75) / height : 0.01)
  }
  parts.add('tilePanel', panel, { frame, hasOwnUvs: true })
  parts.add('stone', framedPanel(width + 0.4, height + 0.4, 0.2, 0.16, 0, 0.55, 0.02), { frame })
  parts.add('stone', block(1.9, 0.62, 0.75, 0, 0.31, 0.38), { frame })
  parts.add('stone', block(2.1, 0.1, 0.9, 0, 0.64, 0.42), { frame })
  parts.add('water', block(1.6, 0.02, 0.5, 0, 0.7, 0.42), { frame })
  parts.add('brass', column(0.03, 0.03, 0.3, 0, 0, 0, 8).rotateX(Math.PI / 2).translate(0, 1.15, 0.16), { frame })
}

function raiseGarlandPosts(district: District) {
  const { parts } = district
  const { x: posts, z, height } = GARLAND_POSTS
  posts.forEach((x, index) => {
    const frame = placeAt(x, LOW_TOWN, z)
    parts.add('stone', block(0.42, 0.5, 0.42, 0, 0.25, 0), { frame })
    parts.add('wood', column(0.045, 0.075, height - 0.4, 0, height / 2 + 0.2, 0, 12), { frame, color: '#2f5a48' })
    parts.add('brass', new SphereGeometry(0.11, 14, 10).translate(0, height + 0.08, 0), { frame })
    hangLantern(district, frame, new Vector3(0, 3.35, -0.02), index === 1 || index === 2)
  })
}

const QUAY_LAMPS = [-42.4, -29.4, -14.8, 1.2, 15.6, 30.6, 42.4]

function lightTheQuay(district: District) {
  for (const x of QUAY_LAMPS) {
    const frame = placeAt(x, LOW_TOWN, 26.95)
    district.parts.add('wood', column(0.05, 0.08, 3.9, 0, 1.95, 0, 12), { frame, color: '#26342f' })
    district.parts.add('wood', column(0.13, 0.17, 0.6, 0, 0.3, 0, 12), { frame, color: '#26342f' })
    hangLantern(district, frame, new Vector3(0, 3.4, 0.02))
  }
}

export function buildPatios(district: District) {
  const { patioLevel, level: laneLevel } = FRONT_LANE
  buildWallFountain(district, -16, -5.7, LANE_FRONT + 0.24)
  buildWell(district, 26.6, patioLevel, 9.8)
  for (const [x, z] of [[24, 13.4], [29.6, 9.4], [35.6, 13.4], [41.4, 9.6], [42.6, 13.3]]) plantOrangeTree(district, x, patioLevel, z)
  for (const x of [-37.8, -29.6]) plantOrangeTree(district, x, laneLevel, 9.9)
  placeBench(district, 38.8, patioLevel, 13.4)
  placeBench(district, 27.8, patioLevel, 13.4)
  const lanePots: [number, number, number][] = [[-41.6, laneLevel, 9.2], [-34.4, laneLevel, 9.2], [23.2, patioLevel, 8.7], [31, patioLevel, 8.9], [36.2, patioLevel, 8.7], [39.6, patioLevel, 8.7]]
  lanePots.forEach(([x, y, z], index) => placeFlowerPot(district, placeAt(x, y, z), new Vector3(), index % 2 === 0 ? GERANIUM : BOUGAINVILLEA))
  const fountainX = -17.4
  buildFountain(district, fountainX, hillHeight(fountainX) + 0.02, trackZ(fountainX) - 10.9)
  for (const x of [-24.8, -21.4, -12.6]) plantOrangeTree(district, x, hillHeight(x), trackZ(x) - 10.1)
  for (const x of [-36, -19.6, 13.6, 29]) plantTree(district, x, LOW_TOWN, 27.5, JACARANDA_VIOLETS)
  for (const { kind, position } of spots) {
    if (kind === 'bench' && position.z > 26) placeBench(district, position.x, position.y, position.z)
  }
  for (const [x, z] of [[-41.4, 13.2], [-36.2, 13.2]]) hangLantern(district, new Matrix4(), new Vector3(x, LOW_TOWN + 2.8, z - 0.9))
  raiseGarlandPosts(district)
  lightTheQuay(district)
}

