import { Vector3 } from 'three'
import type { Physique } from '../../../../alfama-tram/people/physique'
import { mix, smooth } from '../turning'
import { bump, curveThrough } from '../tailoring/curves'
import type { Curve } from '../tailoring/curves'
import type { GarmentMesh } from '../tailoring/garmentMesh'
import { torsoInfluence } from '../tailoring/influences'
import { facingOf, sewButton } from '../tailoring/trimmings'
import type { GracaShapes } from './gracaShapes'

export const NAVY = '#232e49'
export const NAVY_DEEP = '#1f2942'
export const BRASS = '#d3a44c'
const FULL_TURN = Math.PI * 2
const ROLL_FROM = 1.142
const ROLL_TO = 1.4

export function sewLapels(mesh: GarmentMesh, physique: Physique, { jacket }: GracaShapes, edge: Curve) {
  const { scale } = physique
  const joints = torsoInfluence(physique)
  const width = curveThrough([[0, 0.004], [0.12, 0.022], [0.4, 0.042], [0.7, 0.058], [0.88, 0.066], [1, 0.034]])
  const lift = curveThrough([[0, 0], [0.7, 0], [0.9, 0.012], [1, 0.004]])
  const lapelPoint = (sign: number, across: number, along: number, target: Vector3) => {
    const height = mix(ROLL_FROM, ROLL_TO, along)
    const angle = edge(height * scale) + (across * width(along)) / mix(0.125, 0.105, along)
    const rolled = 0.0035 + 0.007 * bump(across, 0.08, 0.2) * smooth(along, 0, 0.2) + 0.0025 * across
    return jacket(sign * angle, (height + across * lift(along)) * scale, rolled, target)
  }
  for (const sign of [1, -1]) {
    mesh.sheet({
      joints,
      color: NAVY,
      fabric: 'serge',
      columns: 10,
      rows: 24,
      isFlipped: sign < 0,
      surface: (across, along, target) => lapelPoint(sign, across, along, target),
      thickness: 0.0036,
      rolled: ['left', 'right', 'top', 'bottom'],
    })
  }
  const foldHeight = curveThrough([[0.4, 1.35], [0.64, 1.411], [0.95, 1.437], [1.42, 1.454], [2, 1.468], [3.2, 1.473]].map(([at, height]) => [at, height * scale] as const))
  const collar = (angle: number, along: number, target: Vector3) => {
    const fromFront = Math.min(angle, FULL_TURN - angle)
    const drop = mix(0.038, 0.034, smooth(fromFront, 0.7, 1.7))
    const height = foldHeight(fromFront) - drop * along * scale
    return jacket(angle, height, 0.0035 + 0.0065 * smooth(along, 0.2, 0.9) + 0.004 * bump(along, 0.12, 0.14), target)
  }
  mesh.sheet({
    joints,
    color: NAVY_DEEP,
    fabric: 'serge',
    columns: 44,
    rows: 8,
    isFlipped: true,
    shade: (_across, along) => mix(0.75, 1, smooth(along, 0, 0.3)),
    surface: (across, along, target) => {
      const start = mix(0.62, 0.5, along)
      return collar(mix(start, FULL_TURN - start, across), along, target)
    },
    thickness: 0.0036,
    rolled: ['top', 'left', 'right'],
  })
  const badgeAngle = edge(1.33 * scale) + 0.36
  const centre = lapelPoint(1, 0.56, 0.7, new Vector3())
  sewButton(mesh, { joints, color: BRASS, fabric: 'brass', centre, facing: facingOf(jacket, badgeAngle, 1.33 * scale, new Vector3()), radius: 0.0085, height: 0.0028, isDomed: true })
}
