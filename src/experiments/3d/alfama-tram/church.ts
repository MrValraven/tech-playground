import { Matrix4, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import type { District } from './district'
import { block, column, latheProfile, placeAt, wallWithOpenings, within } from './geometryKit'
import { buildRoof } from './roofs'
import { BACK_RISE, streetHeight } from './terrain'

const WHITE = '#fbf6ea'
const LIMESTONE = '#f0e6d2'

function buildTower(district: District, frame: Matrix4) {
  const { parts } = district
  const width = 3.3
  const half = width / 2
  const belfryFrom = 11.6
  const belfryHeight = 3.5
  const belfryTo = belfryFrom + belfryHeight
  parts.add('plaster', block(width, belfryFrom + 1, width, 0, belfryFrom / 2 - 0.5, -half), { frame, color: WHITE })
  for (const ledge of [5.2, belfryFrom, belfryTo]) {
    parts.add('stone', block(width + 0.3, 0.16, width + 0.3, 0, ledge, -half), { frame, color: LIMESTONE })
    parts.add('stone', block(width + 0.52, 0.12, width + 0.52, 0, ledge + 0.14, -half), { frame, color: LIMESTONE })
  }
  for (let face = 0; face < 4; face++) {
    const turned = within(within(frame, placeAt(0, 0, -half)), placeAt(0, 0, 0, (face * Math.PI) / 2))
    const faceFrame = within(turned, placeAt(0, belfryFrom + 0.2, half))
    parts.add(
      'plaster',
      wallWithOpenings(
        [
          [-half, 0],
          [half, 0],
          [half, belfryHeight - 0.2],
          [-half, belfryHeight - 0.2],
        ],
        [{ x: 0, y: 0.45, width: 1.35, height: 2.35, isArched: true }],
        0.42
      ),
      { frame: faceFrame, color: WHITE }
    )
    parts.add('stone', new TorusGeometry(0.76, 0.09, 6, 18, Math.PI).translate(0, 2.13, 0.02), { frame: faceFrame, color: LIMESTONE })
    for (const side of [-1, 1]) {
      parts.add('stone', block(0.17, 1.7, 0.12, side * 0.76, 1.28, 0.02), { frame: faceFrame, color: LIMESTONE })
      parts.add('stone', block(0.36, belfryHeight - 0.2, 0.1, side * (half - 0.17), belfryHeight / 2 - 0.1, 0.04), { frame: faceFrame, color: LIMESTONE })
      parts.add('stone', block(0.36, belfryFrom + 1, 0.1, side * (half - 0.17), -belfryFrom / 2 - 0.7, 0.04), { frame: faceFrame, color: LIMESTONE })
    }
    parts.add('stone', block(1.5, 0.12, 0.3, 0, 0.4, 0.05), { frame: faceFrame, color: LIMESTONE })
    const corner = within(turned, placeAt(half, belfryTo + 0.2, half))
    parts.add('stone', latheProfile([[0.24, 0], [0.24, 0.3], [0.13, 0.36], [0.2, 0.55], [0.19, 0.75], [0, 1.35]], 10), { frame: corner, color: LIMESTONE })
  }
  parts.add('stone', new TorusGeometry(0.62, 0.1, 8, 28).translate(0, 8.4, 0.05), { frame, color: LIMESTONE })
  parts.add('lampGlass', column(0.58, 0.58, 0.06, 0, 0, 0, 28).rotateX(Math.PI / 2).translate(0, 8.4, 0.04), { frame, color: '#ffffff' })
  parts.add('iron', block(0.05, 0.42, 0.03, 0, 8.56, 0.1), { frame })
  parts.add('iron', block(0.3, 0.05, 0.03, 0.14, 8.4, 0.1), { frame })
  parts.add('brass', latheProfile([[0.01, 0.85], [0.16, 0.82], [0.26, 0.6], [0.32, 0.28], [0.46, 0.04], [0.42, 0]], 24).translate(0, belfryFrom + 1.5, -half), { frame })
  parts.add('wood', block(width - 0.7, 0.14, 0.14, 0, belfryFrom + 2.42, -half), { frame, color: '#5b3a24' })
  const cap = latheProfile(
    [[1.5, 0], [1.5, 0.5], [1.62, 0.56], [1.62, 0.68], [1.5, 0.76], [1.46, 1.1], [1.26, 1.62], [0.9, 2.02], [0.5, 2.3], [0.34, 2.6], [0.34, 3], [0.44, 3.06], [0.4, 3.16], [0.24, 3.4], [0.08, 3.62], [0, 3.66]],
    8
  )
  parts.add('stone', cap.rotateY(Math.PI / 8).translate(0, belfryTo + 0.18, -half), { frame, color: WHITE })
  parts.add('iron', block(0.06, 1.2, 0.06, 0, belfryTo + 4.3, -half), { frame })
  parts.add('iron', block(0.56, 0.06, 0.06, 0, belfryTo + 4.5, -half), { frame })
}

function buildDome({ parts }: District, frame: Matrix4) {
  const drumRadius = 2.35
  const drumHeight = 2.6
  parts.add('stone', column(drumRadius + 0.28, drumRadius + 0.28, 0.3, 0, 0.15, 0, 48), { frame, color: LIMESTONE })
  parts.add('plaster', column(drumRadius, drumRadius, drumHeight, 0, drumHeight / 2, 0, 48), { frame, color: WHITE })
  parts.add('stone', column(drumRadius + 0.3, drumRadius + 0.18, 0.24, 0, drumHeight, 0, 48), { frame, color: LIMESTONE })
  const bayCount = 10
  for (let bay = 0; bay < bayCount; bay++) {
    const turn = (bay / bayCount) * Math.PI * 2
    const turned = within(frame, placeAt(0, 0, 0, turn))
    parts.add('glassLate', wallWithOpenings([[-0.3, 0.75], [0.3, 0.75], [0.3, 1.7], [0.15, 1.96], [-0.15, 1.96], [-0.3, 1.7]], [], 0.02), {
      frame: within(turned, placeAt(0, 0, drumRadius + 0.03)),
    })
    parts.add('stone', new TorusGeometry(0.37, 0.07, 5, 14, Math.PI).translate(0, 1.66, drumRadius), { frame: turned, color: LIMESTONE })
    for (const side of [-1, 1]) {
      parts.add('stone', block(0.13, 1, 0.12, side * 0.37, 1.18, drumRadius), { frame: turned, color: LIMESTONE })
    }
    const between = within(frame, placeAt(0, 0, 0, turn + Math.PI / bayCount))
    parts.add('stone', block(0.3, drumHeight - 0.3, 0.2, 0, drumHeight / 2 + 0.1, drumRadius + 0.03), { frame: between, color: LIMESTONE })
    parts.add(
      'stone',
      new TorusGeometry(2.42, 0.075, 6, 20, Math.PI * 0.46).rotateY(-Math.PI / 2).translate(0, drumHeight + 0.18, 0),
      { frame: between, color: LIMESTONE }
    )
  }
  parts.add('plaster', new SphereGeometry(2.4, 56, 24, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, drumHeight + 0.14, 0), { frame, color: WHITE })
  const lanternBase = drumHeight + 2.45
  parts.add(
    'stone',
    latheProfile([[0.66, 0], [0.66, 0.16], [0.46, 0.2], [0.46, 1.1], [0.62, 1.16], [0.62, 1.28], [0.5, 1.34], [0.42, 1.62], [0.2, 1.84], [0.06, 1.92], [0, 2]], 24).translate(0, lanternBase, 0),
    { frame, color: WHITE }
  )
  for (let opening = 0; opening < 6; opening++) {
    parts.add('glassLate', block(0.2, 0.62, 0.04, 0, lanternBase + 0.66, 0.46), {
      frame: within(frame, placeAt(0, 0, 0, (opening * Math.PI) / 3)),
    })
  }
  parts.add('brass', new SphereGeometry(0.13, 16, 12).translate(0, lanternBase + 2.08, 0), { frame })
  parts.add('iron', block(0.06, 0.95, 0.06, 0, lanternBase + 2.6, 0), { frame })
  parts.add('iron', block(0.5, 0.06, 0.06, 0, lanternBase + 2.76, 0), { frame })
}

export function buildChurch(district: District, x: number, z: number) {
  const { parts, pieces } = district
  const base = streetHeight(x) + BACK_RISE
  const frame = placeAt(x, base, z)
  const width = 7.2
  const height = 8.4
  const depth = 4.4
  const half = width / 2
  parts.add(
    'plaster',
    wallWithOpenings(
      [
        [-half, -1],
        [half, -1],
        [half, height],
        [half - 0.5, height + 0.35],
        [half - 1.5, height + 0.6],
        [half - 2, height + 1.6],
        [0, height + 2.5],
        [-half + 2, height + 1.6],
        [-half + 1.5, height + 0.6],
        [-half + 0.5, height + 0.35],
        [-half, height],
      ],
      [{ x: 0, y: 5.4, width: 1.5, height: 2.3, isArched: true }],
      0.4
    ),
    { frame, color: WHITE }
  )
  parts.add('glassEvening', block(1.5, 2.3, 0.04, 0, 6.55, -0.22), { frame })
  parts.add('stone', new TorusGeometry(0.84, 0.1, 6, 20, Math.PI).translate(0, 6.95, 0.03), { frame, color: LIMESTONE })
  for (const side of [-1, 1]) {
    parts.add('stone', block(0.18, 1.6, 0.14, side * 0.84, 6.16, 0.03), { frame, color: LIMESTONE })
    parts.add('stone', block(0.42, height + 1, 0.14, side * (half - 0.21), height / 2 - 0.5, 0.05), { frame, color: LIMESTONE })
    pieces.place('sashSurround', within(frame, placeAt(side * 2.2, 5.5, 0)))
    pieces.place('sashGlassLate', within(frame, placeAt(side * 2.2, 5.5, 0.23)))
  }
  parts.add('stone', block(width + 0.2, 0.2, 0.3, 0, height - 0.4, 0.08), { frame, color: LIMESTONE })
  parts.add('stone', block(width + 0.1, 0.16, 0.2, 0, 4.7, 0.05), { frame, color: LIMESTONE })
  parts.add('plaster', block(width - 0.05, height + 1, depth - 0.4, 0, height / 2 - 0.5, -0.4 - (depth - 0.4) / 2), { frame, color: WHITE })
  buildRoof(district, within(frame, placeAt(0, 0, -0.3)), { width, depth: depth - 0.3, base: height, gableColor: WHITE, pitch: 0.36 })
  parts.add('plaster', block(4.3, 2.4, 3.9, 0.4, height + 0.55, -2.5), { frame, color: WHITE })
  parts.add('stone', block(4.5, 0.16, 4.1, 0.4, height + 1.72, -2.5), { frame, color: LIMESTONE })
  const domeScale = new Matrix4().makeScale(0.8, 0.84, 0.8)
  buildDome(district, within(within(frame, placeAt(0.4, height + 1.75, -2.5)), domeScale))
  buildTower(district, within(frame, placeAt(-half - 1.7, 0, 0.25)))
  for (const [floodX, floodY] of [
    [-3.6, 9.6],
    [1.6, 8.2],
  ]) {
    district.floodlights.push(new Vector3(floodX, floodY, 3.2).applyMatrix4(frame))
  }
}
