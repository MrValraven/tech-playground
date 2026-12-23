import { Vector3 } from 'three'
import type { Physique } from '../../../../alfama-tram/people/physique'
import { mix, smooth } from '../turning'
import { bump, curveThrough } from '../tailoring/curves'
import type { GarmentMesh } from '../tailoring/garmentMesh'
import { torsoInfluence } from '../tailoring/influences'
import { facingOf, sewButton } from '../tailoring/trimmings'
import type { CelesteShapes } from './celesteShapes'

export const DRESS = '#ece2cf'
const COLLAR = '#f1e9d9'
const PEARL = '#dfd5c2'
const FULL_TURN = Math.PI * 2
const COLLAR_GAP = 0.055
const WORN_WIDTH = 1.75

export function sewBodice(mesh: GarmentMesh, physique: Physique, { bodice, cardigan }: CelesteShapes) {
  const { scale } = physique
  const joints = torsoInfluence(physique, false)
  mesh.sheet({
    joints,
    color: DRESS,
    fabric: 'blossom',
    columns: 36,
    rows: 26,
    isOutlined: false,
    crease: (_across, along) => 0.3 + 0.5 * bump(along, 0.18, 0.12),
    drape: 0.35,
    surface: (across, along, target) => bodice(mix(-WORN_WIDTH, WORN_WIDTH, across), mix(0.99, 1.468, along) * scale, 0, target),
  })
  mesh.sheet({
    joints,
    color: COLLAR,
    fabric: 'poplin',
    columns: 3,
    rows: 20,
    isOutlined: false,
    surface: (across, along, target) => {
      const height = mix(1.03, 1.45, along) * scale
      const angle = ((across - 0.5) * 0.022 * scale) / 0.12
      return bodice(angle, height, 0.0022, target)
    },
    thickness: 0.0018,
    rolled: ['left', 'right'],
  })
  for (const height of [1.09, 1.145, 1.2, 1.255, 1.31, 1.362]) {
    const centre = bodice(0, height * scale, 0.0035, new Vector3())
    const facing = facingOf(bodice, 0, height * scale, new Vector3())
    sewButton(mesh, { joints, color: PEARL, fabric: 'silk', centre, facing, radius: 0.0052, height: 0.0026, isDomed: true })
  }
  const laidOver = new Vector3()
  const collarDrop = curveThrough([[0.35, 0.085], [1.4, 0.043], [1.9, 0.044], [2.7, 0.06], [3.2, 0.062]])
  mesh.sheet({
    joints,
    color: COLLAR,
    fabric: 'poplin',
    columns: 56,
    rows: 8,
    isFlipped: true,
    shade: (_across, along) => mix(0.75, 1, smooth(along, 0, 0.3)),
    surface: (across, along, target) => {
      const angle = mix(COLLAR_GAP, FULL_TURN - COLLAR_GAP, across)
      const fromFront = Math.min(angle, FULL_TURN - angle)
      const corner = Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - (fromFront - COLLAR_GAP) / 0.42) ** 2.6))
      const drop = collarDrop(fromFront) * mix(0.42, 1, corner)
      const height = (1.47 - drop * along) * scale
      bodice(angle, height, 0.0025 + 0.004 * bump(along, 0.12, 0.12), target)
      cardigan(angle, height, 0.0115 + 0.005 * bump(along, 0.45, 0.3) + 0.0085 * bump(fromFront, 1.55, 0.5) * smooth(along, 0.2, 0.7), laidOver)
      return target.lerp(laidOver, smooth(along, 0, 0.3))
    },
    thickness: 0.0024,
    rolled: ['top', 'left', 'right'],
  })
}
