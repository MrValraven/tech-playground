import { Vector3 } from 'three'
import type { Physique } from '../../../../alfama-tram/people/physique'
import { gracaPlan } from '../../face/plans/graca'
import { mix, smooth } from '../turning'
import { bump, curveThrough } from '../tailoring/curves'
import type { GarmentMesh } from '../tailoring/garmentMesh'
import { torsoInfluence } from '../tailoring/influences'
import { facingOf, sewButton } from '../tailoring/trimmings'
import type { GracaShapes } from './gracaShapes'

export const CREAM = '#efe3c9'
const PEARL = '#f6efdf'
const FULL_TURN = Math.PI * 2
const WORN_WIDTH = 1.6
const COLLAR_START = 0.4
const STAND_START = 2.2
const openingAt = curveThrough([[1.318, -0.03], [1.335, 0.07], [1.37, 0.27], [1.41, 0.52], [1.445, 0.82], [1.466, 1.1]])
const foldAt = curveThrough([...[1.38, 1.395, 1.41, 1.428, 1.445, 1.458].map(height => [openingAt(height), height] as const), [1.5, 1.476], [2.2, 1.486], [3.2, 1.488]])

export function sewBlouse(mesh: GarmentMesh, physique: Physique, shapes: GracaShapes) {
  const { blouse } = shapes
  const { scale } = physique
  const joints = torsoInfluence(physique, false)
  mesh.sheet({
    joints,
    color: gracaPlan.tones.skin,
    fabric: 'skin',
    columns: 20,
    rows: 12,
    isOutlined: false,
    shade: (_across, along) => mix(1, 0.86, smooth(along, 0.6, 1)),
    surface: (across, along, target) => {
      const angle = mix(-1.5, 1.5, across)
      const height = mix(1.29, 1.468, along)
      const collarbone = 0.0032 * bump(height, 1.412 + 0.012 * Math.abs(angle), 0.009) * smooth(Math.abs(angle), 0.12, 0.4)
      const hollow = 0.004 * bump(height, 1.424, 0.012) * bump(angle, 0, 0.16)
      return blouse(angle, height * scale, collarbone - hollow - 0.005, target)
    },
  })
  for (const sign of [1, -1]) {
    mesh.sheet({
      joints,
      color: CREAM,
      fabric: 'poplin',
      columns: 13,
      rows: 24,
      isOutlined: false,
      isFlipped: sign < 0,
      crease: 0.35,
      drape: (_across, along) => 0.3 * (1 - along),
      surface: (across, along, target) => {
        const height = mix(1.12, 1.464, along)
        const edge = openingAt(height)
        return blouse(sign * mix(edge, WORN_WIDTH, across ** 1.15), height * scale, sign > 0 ? 0.002 : 0, target)
      },
      thickness: 0.002,
      rolled: ['left'],
    })
  }
  for (const height of [1.302, 1.246, 1.19]) {
    const centre = blouse(0.012, height * scale, 0.0035, new Vector3())
    sewButton(mesh, { joints, color: PEARL, fabric: 'plain', centre, facing: facingOf(blouse, 0.012, height * scale, new Vector3()), radius: 0.0052, height: 0.0024 })
  }
  sewCollar(mesh, physique, shapes)
}

function sewCollar(mesh: GarmentMesh, physique: Physique, { blouse, neck }: GracaShapes) {
  const { scale } = physique
  const joints = torsoInfluence(physique, false)
  const middle = (neck.front - neck.back) / 2
  const besideNeck = (angle: number, height: number, room: number, target: Vector3) => {
    const halfDepth = (neck.front + neck.back) / 2 + room
    return target.set(Math.sin(angle) * (neck.side + room) * scale, height * scale, (middle + Math.cos(angle) * halfDepth) * scale)
  }
  mesh.sheet({
    joints,
    color: CREAM,
    fabric: 'poplin',
    columns: 30,
    rows: 3,
    surface: (across, along, target) => {
      const angle = mix(STAND_START, FULL_TURN - STAND_START, across)
      return besideNeck(angle, mix(1.425, foldAt(Math.min(angle, FULL_TURN - angle)), along), 0.005, target)
    },
    thickness: 0.002,
    rolled: ['top'],
  })
  mesh.sheet({
    joints,
    color: CREAM,
    fabric: 'poplin',
    columns: 46,
    rows: 7,
    isFlipped: true,
    shade: (_across, along) => mix(0.84, 1, smooth(along, 0, 0.3)),
    surface: (across, along, target) => {
      const start = COLLAR_START + 0.2 * along
      const angle = mix(start, FULL_TURN - start, across)
      const fromFront = Math.min(angle, FULL_TURN - angle)
      const folded = foldAt(Math.min(Math.PI, fromFront - 0.2 * along * (1 - smooth(fromFront, 0.6, 1.4))))
      const drop = mix(0.062, 0.04, smooth(fromFront, 0.5, 1.3))
      const height = folded - drop * along
      return blouse(angle, height * scale, 0.0045 + 0.004 * bump(along, 0.14, 0.16) + 0.003 * along, target)
    },
    thickness: 0.0024,
    rolled: ['top', 'left', 'right'],
  })
}
