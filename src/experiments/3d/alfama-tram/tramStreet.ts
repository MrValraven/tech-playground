import { CatmullRomCurve3, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { hangLantern } from './district'
import type { District } from './district'
import { block, column, latheProfile, placeAt } from './geometryKit'
import { loftSections, sampleRange, sweepAlongStreet } from './loft'
import { pickFrom, randomBetween } from './random'
import {
  PAVEMENT_EDGE,
  PAVEMENT_LIFT,
  PLINTH,
  RAIL_OFFSET,
  RETAINING_WALL_Z,
  ROAD_HALF_WIDTH,
  TERRACE_LEFT,
  WIRE_HEIGHT,
  acrossStreet,
  streetFrame,
  wirePoint,
} from './terrain'

const COBBLE_COLORS = ['#7d7a75', '#8b8781', '#6c6a67', '#98928a', '#757069', '#878a8c', '#a09a90'] as const
const COBBLE_SPACING = 0.2
const POLE_SPOTS = [-35.4, -20.6, -13.2, 0.6, 14.4, 24.6, 36]
const LIT_POLES = new Set([-13.2, 0.6, 14.4])
const POLE_GREEN = '#2f5a48'

const strungWire = (points: Vector3[], radius: number) =>
  new TubeGeometry(new CatmullRomCurve3(points), Math.max(8, points.length * 3), radius, 5)

function layRoad({ parts, pieces, random }: District) {
  const { left, right } = PLINTH
  parts.add('mortar', sweepAlongStreet(left, right, [[-ROAD_HALF_WIDTH - 0.1, 0], [ROAD_HALF_WIDTH + 0.1, 0]]), { hasOwnUvs: true })
  const lanes = Math.round((ROAD_HALF_WIDTH * 2) / COBBLE_SPACING) - 1
  for (let lane = 0; lane < lanes; lane++) {
    const lateral = (lane - (lanes - 1) / 2) * COBBLE_SPACING
    if (Math.abs(Math.abs(lateral) - RAIL_OFFSET) < 0.09) continue
    const shift = lane % 2 === 0 ? 0 : COBBLE_SPACING / 2
    for (let x = left + 0.1 + shift; x < right - 0.08; x += COBBLE_SPACING) {
      const cobble = streetFrame(x, lateral + randomBetween(random, -0.008, 0.008), randomBetween(random, -0.012, 0.008))
      cobble.scale(new Vector3(randomBetween(random, 0.172, 0.19), 0.12, randomBetween(random, 0.172, 0.19)))
      pieces.place('cobble', cobble, pickFrom(random, COBBLE_COLORS))
    }
  }
  for (const side of [-1, 1]) {
    const center = side * RAIL_OFFSET
    const headFrom = center - 0.05
    const profile: [number, number][] =
      side === -1
        ? [[headFrom, 0], [headFrom, 0.056], [center + 0.012, 0.056], [center + 0.012, 0.012], [center + 0.042, 0.012], [center + 0.042, 0.052], [center + 0.062, 0.052], [center + 0.062, 0]]
        : [[center - 0.062, 0], [center - 0.062, 0.052], [center - 0.042, 0.052], [center - 0.042, 0.012], [center - 0.012, 0.012], [center - 0.012, 0.056], [center + 0.05, 0.056], [center + 0.05, 0]]
    parts.add('steel', sweepAlongStreet(left, right, profile, 0.4), { hasOwnUvs: true })
  }
}

function layPavements({ parts, pieces }: District) {
  const { left, right } = PLINTH
  const kerbLateral = ROAD_HALF_WIDTH + 0.1
  for (let x = left + 0.5; x < right; x += 0.98) {
    for (const side of [-1, 1]) pieces.place('kerbStone', streetFrame(x, side * kerbLateral, 0))
  }
  const inner = kerbLateral + 0.08
  parts.add('border', sweepAlongStreet(left, right, [[-inner - 1.3, PAVEMENT_LIFT], [-inner, PAVEMENT_LIFT]]), { hasOwnUvs: true })
  parts.add('border', sweepAlongStreet(left, right, [[inner, PAVEMENT_LIFT], [inner + 1.3, PAVEMENT_LIFT]]), { hasOwnUvs: true })
  const alongs = sampleRange(left, TERRACE_LEFT, 0.3)
  const besideWall = alongs.map(x => {
    const edge = acrossStreet(x, inner + 1.3, PAVEMENT_LIFT)
    return [edge, new Vector3(edge.x, edge.y, RETAINING_WALL_Z)]
  })
  parts.add(
    'waves',
    loftSections(besideWall, (section, point) => [besideWall[section][point].x, besideWall[section][point].z]),
    { hasOwnUvs: true }
  )
  parts.add('border', sweepAlongStreet(TERRACE_LEFT + 12.8, right, [[inner + 1.3, PAVEMENT_LIFT], [inner + 2.6, PAVEMENT_LIFT]]), { hasOwnUvs: true })
}

function anchorWireEnds({ parts }: District) {
  for (const x of [PLINTH.left + 0.45, PLINTH.right - 0.45]) {
    const wire = wirePoint(x)
    for (const side of [-1, 1]) {
      const foot = acrossStreet(x, side * (ROAD_HALF_WIDTH + 0.55), PAVEMENT_LIFT)
      const height = wire.y - foot.y + 0.35
      const frame = placeAt(foot.x, foot.y, foot.z)
      parts.add('wood', column(0.05, 0.08, height, 0, height / 2, 0, 14), { frame, color: POLE_GREEN })
      parts.add('wood', column(0.12, 0.16, 0.6, 0, 0.3, 0, 14), { frame, color: POLE_GREEN })
      parts.add('brass', latheProfile([[0.05, 0], [0.11, 0.07], [0.08, 0.17], [0, 0.22]], 14), { frame: placeAt(foot.x, foot.y + height, foot.z) })
    }
    const span = (ROAD_HALF_WIDTH + 0.55) * 2
    parts.add('wood', block(0.07, 0.09, span, x, wire.y + 0.05, wire.z), { color: POLE_GREEN })
  }
}

function buildTramPoles(district: District) {
  const { parts } = district
  for (const spot of POLE_SPOTS) {
    const foot = acrossStreet(spot, ROAD_HALF_WIDTH + 0.62, PAVEMENT_LIFT)
    const wire = wirePoint(spot)
    const frame = placeAt(foot.x, foot.y, foot.z)
    const top = wire.y - foot.y + 0.85
    const reach = foot.z - wire.z
    const painted = { frame, color: POLE_GREEN }
    const pole: BufferGeometry[] = [
      column(0.05, 0.085, top, 0, top / 2, 0, 14),
      column(0.13, 0.17, 0.7, 0, 0.35, 0, 14),
      column(0.1, 0.13, 0.1, 0, 0.74, 0, 14),
      column(0.09, 0.09, 0.07, 0, 2.5, 0, 14),
      column(0.015, 0.09, 0.26, 0, top + 0.13, 0, 14),
      block(0.055, 0.055, reach + 0.25, 0, top - 0.5, -reach / 2),
      block(0.03, 0.34, 0.03, 0, top - 0.68, -reach),
      new TorusGeometry(0.62, 0.02, 6, 16, Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, top - 1.12, -0.64),
      new TorusGeometry(0.13, 0.016, 6, 16).rotateY(Math.PI / 2).translate(0, top - 0.67, -0.19),
    ]
    pole.forEach(geometry => parts.add('wood', geometry, painted))
    hangLantern(district, frame, new Vector3(0, 3.5, 0.04), LIT_POLES.has(spot))
    const facade = acrossStreet(spot, -PAVEMENT_EDGE, WIRE_HEIGHT + 0.7)
    const poleTop = new Vector3(foot.x, foot.y + top - 0.5, foot.z)
    parts.add('iron', strungWire([poleTop, new Vector3(wire.x, wire.y + 0.32, wire.z), facade], 0.014))
  }
  const alongs = sampleRange(PLINTH.left + 0.45, PLINTH.right - 0.45, 1)
  parts.add('iron', strungWire(alongs.map(x => wirePoint(x)), 0.022), { color: '#6b4a35' })
}

export function buildTramStreet(district: District) {
  layRoad(district)
  layPavements(district)
  buildTramPoles(district)
  anchorWireEnds(district)
}
