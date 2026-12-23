import { TorusGeometry, SphereGeometry, Vector3 } from 'three'
import { hangLantern } from './district'
import type { District } from './district'
import { block, column, framedPanel, latheProfile, placeAt, wallWithOpenings, within } from './geometryKit'
import { buildRoof } from './roofs'

const WHITE = '#fbf7ee'
const LIMESTONE = '#efe3cb'
const WIDTH = 5.7
const HALF = WIDTH / 2
const EAVE = 6.1

function buildBellGable(district: District, x: number, base: number, z: number) {
  const { parts } = district
  const frame = placeAt(x, base, z)
  parts.add(
    'plaster',
    wallWithOpenings(
      [[-0.95, 0], [0.95, 0], [0.95, 2], [0.6, 2.2], [0, 2.75], [-0.6, 2.2], [-0.95, 2]],
      [{ x: 0, y: 0.4, width: 0.95, height: 1.45, isArched: true }],
      0.5
    ),
    { frame, color: WHITE }
  )
  parts.add('stone', new TorusGeometry(0.54, 0.06, 6, 16, Math.PI).translate(0, 1.38, 0.02), { frame, color: LIMESTONE })
  parts.add('stone', block(2.1, 0.12, 0.62, 0, 0.02, -0.25), { frame, color: LIMESTONE })
  parts.add('stone', block(0.5, 0.1, 0.6, 0, 2.76, -0.25), { frame, color: LIMESTONE })
  parts.add('brass', latheProfile([[0.01, 0.52], [0.12, 0.5], [0.18, 0.34], [0.22, 0.14], [0.31, 0], [0.28, -0.02]], 18).translate(0, 0.72, -0.25), { frame })
  parts.add('iron', block(0.05, 0.8, 0.05, 0, 3.2, -0.25), { frame })
  parts.add('iron', block(0.4, 0.05, 0.05, 0, 3.32, -0.25), { frame })
}

export function buildChapel(district: District, x: number, ground: number, front: number, depth: number) {
  const { parts, pieces } = district
  const frame = placeAt(x, ground, front)
  parts.add(
    'plaster',
    wallWithOpenings(
      [
        [-HALF, -0.6],
        [HALF, -0.6],
        [HALF, EAVE],
        [HALF - 0.35, EAVE + 0.5],
        [1.5, EAVE + 1],
        [0.95, EAVE + 1.75],
        [-0.95, EAVE + 1.75],
        [-1.5, EAVE + 1],
        [-HALF + 0.35, EAVE + 0.5],
        [-HALF, EAVE],
      ],
      [
        { x: 0, y: 0.16, width: 1.5, height: 2.9, isArched: true },
        { x: 0, y: 4.35, width: 1.1, height: 1.1, isArched: true },
      ],
      0.4
    ),
    { frame, color: WHITE }
  )
  parts.add('wood', block(1.5, 2.9, 0.08, 0, 1.6, -0.28), { frame, color: '#8c2f26' })
  for (const seam of [-0.37, 0, 0.37]) parts.add('wood', block(0.05, 2.9, 0.04, seam, 1.6, -0.22), { frame, color: '#5f1d17' })
  parts.add('stone', new TorusGeometry(0.84, 0.1, 6, 20, Math.PI).translate(0, 2.31, 0.02), { frame, color: LIMESTONE })
  parts.add('glassEvening', block(1.1, 1.1, 0.03, 0, 4.9, -0.2), { frame })
  parts.add('stone', new TorusGeometry(0.62, 0.08, 6, 24).translate(0, 4.9, 0.03), { frame, color: LIMESTONE })
  parts.add('stone', block(2.7, 0.16, 0.7, 0, 0.06, 0.25), { frame, color: LIMESTONE })
  parts.add('stone', block(3.2, 0.12, 1.1, 0, -0.03, 0.35), { frame, color: LIMESTONE })
  for (const side of [-1, 1]) {
    parts.add('stone', block(0.2, 2.2, 0.14, side * 0.84, 1.25, 0.03), { frame, color: LIMESTONE })
    parts.add('stone', block(0.4, EAVE + 0.6, 0.12, side * (HALF - 0.2), EAVE / 2 - 0.3, 0.04), { frame, color: LIMESTONE })
    parts.add('inkGarland', block(1.05, 1.9, 0.04, side * 1.72, 2, 0.02), { frame })
    parts.add('stone', framedPanel(1.25, 2.1, 0.1, 0.1, side * 1.72, 0.95, 0.03), { frame, color: LIMESTONE })
    parts.add('stone', new SphereGeometry(0.17, 12, 10).translate(side * (HALF - 0.18), EAVE + 0.72, -0.2), { frame, color: LIMESTONE })
    parts.add('stone', column(0.1, 0.16, 0.4, side * (HALF - 0.18), EAVE + 0.45, -0.2, 10), { frame, color: LIMESTONE })
    hangLantern(district, frame, new Vector3(side * 1.72, 3.5, 0.02))
  }
  parts.add('stone', block(WIDTH + 0.1, 0.16, 0.2, 0, EAVE - 0.1, 0.06), { frame, color: LIMESTONE })
  parts.add('plaster', block(WIDTH - 0.06, EAVE + 0.6, depth - 0.4, 0, EAVE / 2 - 0.3, -0.4 - (depth - 0.4) / 2), { frame, color: WHITE })
  const nave = placeAt(x + HALF, ground, front - 0.2 - depth / 2, Math.PI / 2)
  buildRoof(district, nave, { width: depth - 0.4, depth: WIDTH, base: EAVE, pitch: 0.4, gableColor: WHITE })
  const flank = within(frame, placeAt(-HALF + 0.02, 0, -depth / 2, -Math.PI / 2))
  for (const offset of [-1.2, 1.2]) {
    const pane = within(flank, placeAt(offset, 3.4, 0.1).scale(new Vector3(1, 1, 0.45)))
    pieces.place('atticSurround', pane)
    pieces.place('atticGlassEvening', pane)
  }
  buildBellGable(district, x, ground + EAVE + 1.7, front)
}
