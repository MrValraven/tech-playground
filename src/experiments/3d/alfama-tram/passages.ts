import { Matrix4, TorusGeometry, Vector3 } from 'three'
import { hangLantern } from './district'
import type { District } from './district'
import { block, placeAt, wallWithOpenings, within } from './geometryKit'
import { buildRoof } from './roofs'
import { LOW_TOWN, WEST_ALLEY_X, EAST_ALLEY_X, ALLEY, PAVEMENT_EDGE, hillHeight, stairPath, stairwayNamed, streetHeight, trackZ } from './terrain'

interface Archway {
  x: number
  ground: number
  z: number
  turn?: number
  span: number
  clearance: number
  depth: number
  color: string
  hasRoom?: boolean
}

function buildArchway(district: District, { x, ground, z, turn = 0, span, clearance, depth, color, hasRoom }: Archway) {
  const { parts, pieces } = district
  const frame = placeAt(x, ground, z, turn)
  const half = span / 2 + 0.35
  const top = clearance + (hasRoom ? 3 : 0.55)
  parts.add(
    'plaster',
    wallWithOpenings(
      [[-half, -0.8], [half, -0.8], [half, top], [-half, top]],
      [{ x: 0, y: -0.7, width: span - 0.3, height: clearance + 0.7, isArched: true }],
      depth
    ),
    { frame, color }
  )
  for (const face of [0.02, -depth - 0.02]) {
    parts.add('stone', new TorusGeometry((span - 0.3) / 2 + 0.06, 0.1, 6, 20, Math.PI).translate(0, clearance - (span - 0.3) / 2, face), { frame })
    for (const side of [-1, 1]) {
      const jambHeight = clearance - (span - 0.3) / 2 + 0.7
      parts.add('stone', block(0.2, jambHeight, 0.14, side * ((span - 0.3) / 2 + 0.06), jambHeight / 2 - 0.7, face), { frame })
    }
  }
  if (hasRoom) {
    for (const [face, facing] of [[0, 0], [-depth, Math.PI]] as const) {
      const pane = within(within(frame, placeAt(0, clearance + 0.7, face, facing)), new Matrix4().makeScale(1, 1, 0.5).setPosition(0, 0, 0.1))
      pieces.place('sashSurround', pane)
      pieces.place('sashCasement', pane, '#f3efe4')
      pieces.place('sashGlassEarly', pane)
    }
    buildRoof(district, frame, { width: half * 2, depth, base: top, pitch: 0.4, gableColor: color })
  } else {
    parts.add('stone', block(half * 2, 0.12, depth + 0.16, 0, top + 0.05, -depth / 2), { frame })
  }
  hangLantern(district, frame, new Vector3(0, clearance - 0.35, -0.12))
}

export function buildPassages(district: District) {
  const alleyMouth = (center: number) => trackZ(center) - PAVEMENT_EDGE
  buildArchway(district, { x: WEST_ALLEY_X, ground: streetHeight(WEST_ALLEY_X) + 0.5, z: alleyMouth(WEST_ALLEY_X) - 1.4, span: 2.6, clearance: 3.4, depth: 2.6, color: '#e8b099', hasRoom: true })
  buildArchway(district, { x: ALLEY.center, ground: streetHeight(ALLEY.center) + 2, z: alleyMouth(ALLEY.center) - 3.9, span: 2.6, clearance: 2.9, depth: 0.9, color: '#f3ecdf' })
  buildArchway(district, { x: EAST_ALLEY_X, ground: streetHeight(EAST_ALLEY_X) + 1.9, z: alleyMouth(EAST_ALLEY_X) - 3.4, span: 2.6, clearance: 3, depth: 1.4, color: '#e6cf9f' })
  buildArchway(district, { x: WEST_ALLEY_X, ground: hillHeight(WEST_ALLEY_X) + 1.9, z: -14.4, span: 2.6, clearance: 3, depth: 1, color: '#f3ecdf' })
  buildArchway(district, { x: EAST_ALLEY_X, ground: hillHeight(EAST_ALLEY_X) + 0.9, z: -13.6, span: 2.6, clearance: 3.1, depth: 2.4, color: '#9fbccb', hasRoom: true })
  buildArchway(district, { x: -31.3, ground: LOW_TOWN, z: 20.5, span: 2.3, clearance: 3.2, depth: 5, color: '#eec26a', hasRoom: true })
  const [beco] = stairPath(stairwayNamed('eastBecoFoot')).slice(5)
  buildArchway(district, { x: 11.3, ground: beco.y, z: beco.z, span: 2.7, clearance: 3.1, depth: 1.2, color: '#dd8a7c' })
  for (const step of [9, 20]) {
    const spot = stairPath(stairwayNamed('eastBecoTop'))[step]
    buildArchway(district, { x: spot.x, ground: spot.y, z: 13.45, turn: Math.PI / 2, span: 2.5, clearance: 3, depth: 0.7, color: '#f3ecdf' })
  }
}
