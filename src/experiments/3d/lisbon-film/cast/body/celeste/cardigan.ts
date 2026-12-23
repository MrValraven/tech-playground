import { Vector3 } from 'three'
import type { Physique } from '../../../../alfama-tram/people/physique'
import { SIDES } from '../skeleton'
import { mix, smooth } from '../turning'
import { bump, curveThrough } from '../tailoring/curves'
import type { GarmentMesh } from '../tailoring/garmentMesh'
import { armInfluence, torsoInfluence } from '../tailoring/influences'
import { ribbonSurface } from '../tailoring/ribbon'
import { facingOf, sewButton } from '../tailoring/trimmings'
import { armholeTuck, createTubeShape, sleeveKnots, tubeSurface, wristTuck } from '../tailoring/tubes'
import type { CelesteShapes } from './celesteShapes'

const WOOL = '#2a706e'
const BAND = '#27696a'
const BUTTON = '#cfc3ac'
const HEM = 0.832
const RIB_TOP = 0.878
const NECK_TOP = 1.434
const HALF_TURN = Math.PI
const CUFF_ROOM = 0.052

export function knitCardigan(mesh: GarmentMesh, physique: Physique, { cardigan }: CelesteShapes) {
  const { scale, shoulder, shoulderSpread, upperArm, forearm } = physique
  const joints = torsoInfluence(physique)
  const openAngle = curveThrough([[HEM, 0.33], [0.95, 0.27], [1.1, 0.25], [1.2, 0.31], [1.3, 0.47], [1.38, 0.72], [1.415, 0.95], [NECK_TOP, 1.42]], scale)
  const bodyHeight = (along: number) => mix(HEM, NECK_TOP, along) * scale
  const looseness = (angle: number, height: number) => 0.0035 * Math.sin(angle * 7 + 1.2) * bump(height, 0.98 * scale, 0.09 * scale)

  mesh.sheet({
    joints,
    color: WOOL,
    fabric: 'knit',
    columns: 52,
    rows: 34,
    crease: (_across, along) => 0.35 + 0.3 * bump(along, 0.34, 0.14),
    drape: (_across, along) => 0.55 * (1 - smooth(along, 0.5, 0.9)),
    shade: (across, along) => 1 - 0.4 * bump(along, 0.72, 0.2) * bump(Math.abs(Math.sin(across * HALF_TURN * 2)), 1, 0.25),
    surface: (across, along, target) => {
      const height = bodyHeight(along)
      const open = openAngle(height)
      const angle = mix(open, HALF_TURN * 2 - open, across)
      const gathered = 0.004 * bump(height, RIB_TOP * scale, 0.02 * scale)
      return cardigan(angle, height, looseness(angle, height) + gathered, target)
    },
    thickness: 0.0045,
    rolled: ['left', 'right', 'top'],
  })
  mesh.sheet({
    joints,
    color: BAND,
    fabric: 'rib',
    columns: 52,
    rows: 4,
    drape: 0.3,
    surface: (across, along, target) => {
      const height = mix(HEM, RIB_TOP, along) * scale
      const open = openAngle(height)
      return cardigan(mix(open, HALF_TURN * 2 - open, across), height, 0.0035 * smooth(1 - along, 0, 0.2) + looseness(0, height), target)
    },
    thickness: 0.0055,
    rolled: ['bottom', 'left', 'right'],
  })

  const spotOnEdge = (along: number) => {
    const rising = 0.42
    const top = NECK_TOP * scale
    const bottom = HEM * scale
    if (along < rising) {
      const height = mix(bottom, top, along / rising)
      return [openAngle(height), height] as const
    }
    if (along > 1 - rising) {
      const height = mix(bottom, top, (1 - along) / rising)
      return [HALF_TURN * 2 - openAngle(height), height] as const
    }
    const open = openAngle(top)
    return [mix(open, HALF_TURN * 2 - open, (along - rising) / (1 - rising * 2)), top] as const
  }
  const path = (along: number, target: Vector3) => {
    const [angle, height] = spotOnEdge(along)
    return cardigan(angle, height, 0.0015, target)
  }
  const facing = (along: number, target: Vector3) => {
    const [angle, height] = spotOnEdge(along)
    return facingOf(cardigan, angle, height, target)
  }
  mesh.sheet({
    joints,
    color: BAND,
    fabric: 'rib',
    columns: 8,
    rows: 76,
    isOutlined: false,
    surface: ribbonSurface({ path, facing, width: 0.03 * scale, height: 0.0055 }),
    thickness: 0.003,
    rolled: ['top', 'bottom', 'left', 'right'],
  })
  for (const along of [0.03, 0.105, 0.18, 0.255]) {
    const centre = path(along, new Vector3())
    const outward = facing(along, new Vector3())
    centre.addScaledVector(outward, 0.0062)
    sewButton(mesh, { joints, color: BUTTON, fabric: 'plain', centre, facing: outward, radius: 0.0088, height: 0.0032 })
  }

  const wrist = shoulder - upperArm - forearm
  const elbow = shoulder - upperArm
  const shape = createTubeShape(scale, sleeveKnots(physique, { wrist: 0.0355, forearm: 0.0445, elbow: 0.0475, upper: 0.0545, shoulder: 0.06 }))
  const tucked = armholeTuck(physique, 0.06)
  const fitted = wristTuck(physique)
  for (const side of SIDES) {
    const armJoints = armInfluence(physique, side)
    const sleeveHeight = shape.toHeight - shape.fromHeight
    mesh.sheet({
      joints: armJoints,
      color: WOOL,
      fabric: 'knit',
      columns: 24,
      rows: 42,
      isClosed: true,
      crease: (_across, along) => 0.45 + 0.75 * bump(along * sleeveHeight + shape.fromHeight, elbow, 0.05 * scale) + 0.5 * bump(along, 0.1, 0.08),
      shade: (across, along) => 1 - 0.45 * smooth(along, 0.66, 0.92) * bump(Math.min(across, 1 - across), 0, 0.16),
      surface: tubeSurface(shape, shoulderSpread, side, (angle, height) => {
        const gathered = 0.006 * bump(height, wrist + CUFF_ROOM * scale, 0.018 * scale)
        const inner = Math.cos(angle)
        const folds = 0.0026 * Math.sin((height - elbow) * 190) * bump(height, elbow, 0.042 * scale) * inner
        return tucked(angle, height) + fitted(angle, height) + gathered + folds
      }),
    })
    mesh.sheet({
      joints: armJoints,
      color: BAND,
      fabric: 'rib',
      columns: 24,
      rows: 5,
      isClosed: true,
      surface: tubeSurface({ ...shape, fromHeight: wrist - 0.004 * scale, toHeight: wrist + CUFF_ROOM * scale }, shoulderSpread, side, (angle, height) => fitted(angle, height) + 0.001 + 0.003 * bump(height, wrist + 0.012 * scale, 0.02 * scale)),
      thickness: 0.0045,
      rolled: ['bottom'],
    })
  }
}
