import { Vector3 } from 'three'
import type { Physique } from '../../../../alfama-tram/people/physique'
import { SIDES, sideSign } from '../skeleton'
import { mix, smooth } from '../turning'
import { bump, curveThrough } from '../tailoring/curves'
import type { ClothFinish, GarmentMesh } from '../tailoring/garmentMesh'
import { armInfluence, torsoInfluence } from '../tailoring/influences'
import { facingOf, sewButton } from '../tailoring/trimmings'
import { armholeTuck, createTubeShape, sleeveKnots, tubeSurface, wristTuck } from '../tailoring/tubes'
import { CREAM } from './blouse'
import type { GracaShapes } from './gracaShapes'
import { BRASS, NAVY, NAVY_DEEP, sewLapels } from './lapels'

const FULL_TURN = Math.PI * 2
const HEM = 0.775
const TOP = 1.45

export function tailorJacket(mesh: GarmentMesh, physique: Physique, shapes: GracaShapes) {
  const { scale } = physique
  const { jacket } = shapes
  const joints = torsoInfluence(physique, true, 0.45)
  const cloth: ClothFinish = { joints, color: NAVY, fabric: 'serge' }
  const leftEdge = curveThrough([[HEM, 0.07], [0.84, -0.03], [1.13, -0.05], [1.17, 0.05], [1.21, 0.155], [1.29, 0.285], [1.36, 0.43], [1.41, 0.64], [1.435, 0.95], [TOP, 1.42]], scale)
  const rightEdge = curveThrough([[HEM, 0.08], [0.84, -0.07], [1.13, -0.1], [1.17, 0.02], [1.21, 0.155], [1.29, 0.285], [1.36, 0.43], [1.41, 0.64], [1.435, 0.95], [TOP, 1.42]], scale)

  mesh.sheet({
    ...cloth,
    columns: 60,
    rows: 34,
    crease: (_across, along) => 0.22 + 0.4 * bump(along, 0.42, 0.1),
    drape: (_across, along) => 0.35 * (1 - smooth(along, 0.15, 0.6)),
    shade: (across, along) => 1 - 0.4 * bump(along, 0.76, 0.2) * bump(Math.abs(Math.sin(across * FULL_TURN)), 1, 0.25),
    surface: (across, along, target) => {
      const height = mix(HEM, TOP, along) * scale
      const angle = mix(leftEdge(height), FULL_TURN - rightEdge(height), across)
      const isClosing = 1 - smooth(height, 1.14 * scale, 1.2 * scale)
      const overlap = isClosing * (0.0035 * smooth(angle, FULL_TURN - 0.35, FULL_TURN - 0.05) - 0.002 * smooth(0.3 - angle, 0, 0.3))
      const backVent = -0.004 * bump(angle, Math.PI, 0.05) * (1 - smooth(along, 0.02, 0.3))
      const flare = 0.005 * Math.sin(angle * 7 + 0.6) * (1 - smooth(along, 0, 0.24))
      return jacket(angle, height, overlap + backVent + flare, target)
    },
    thickness: 0.004,
    rolled: ['bottom', 'left', 'right', 'top'],
  })
  sewLapels(mesh, physique, shapes, leftEdge)
  for (const height of [1.128, 1.05, 0.972, 0.894]) {
    const centre = jacket(FULL_TURN + 0.012, height * scale, 0.0055, new Vector3())
    sewButton(mesh, { joints, color: BRASS, fabric: 'brass', centre, facing: facingOf(jacket, 0.012, height * scale, new Vector3()), radius: 0.0105, height: 0.006, isDomed: true })
  }
  sewPockets(mesh, physique, shapes, cloth)
  sewSleeves(mesh, physique, cloth)
}

function sewPockets(mesh: GarmentMesh, { scale }: Physique, { jacket }: GracaShapes, cloth: ClothFinish) {
  const flaps = [
    { from: 0.6, to: 1.18, top: 0.945, drop: 0.036, sides: [1, -1] },
  ]
  for (const { from, to, top, drop, sides } of flaps) {
    for (const sign of sides) {
      mesh.sheet({
        ...cloth,
        color: NAVY_DEEP,
        columns: 10,
        rows: 4,
        isOutlined: false,
        isFlipped: sign > 0,
        shade: (_across, along) => mix(0.7, 1, smooth(along, 0, 0.3)),
        surface: (across, along, target) => {
          const corner = 0.12 * Math.max(0, Math.abs(across * 2 - 1) - 0.6) ** 2
          return jacket(sign * mix(from, to, across), (top - drop * along * (1 - corner * 2)) * scale, 0.0025 + 0.003 * smooth(along, 0, 0.25), target)
        },
        thickness: 0.003,
        rolled: ['top', 'left', 'right'],
      })
    }
  }
}

function sewSleeves(mesh: GarmentMesh, physique: Physique, cloth: ClothFinish) {
  const { scale, shoulder, shoulderSpread, upperArm, forearm } = physique
  const wrist = shoulder - upperArm - forearm
  const elbow = shoulder - upperArm
  const shape = createTubeShape(scale, sleeveKnots(physique, { wrist: 0.0385, forearm: 0.0445, elbow: 0.0455, upper: 0.0505, shoulder: 0.0575 }))
  const tucked = armholeTuck(physique, 0.0575)
  const fitted = wristTuck(physique)
  const cuffTop = wrist + 0.082 * scale
  for (const side of SIDES) {
    const joints = armInfluence(physique, side)
    const length = shape.toHeight - shape.fromHeight
    mesh.sheet({
      ...cloth,
      joints,
      columns: 24,
      rows: 40,
      isClosed: true,
      crease: (_across, along) => 0.22 + 0.75 * bump(along * length + shape.fromHeight, elbow, 0.05 * scale),
      shade: (across, along) => 1 - 0.45 * smooth(along, 0.66, 0.92) * bump(Math.min(across, 1 - across), 0, 0.16),
      surface: tubeSurface(shape, shoulderSpread, side, (angle, height) => tucked(angle, height) + fitted(angle, height) + 0.0022 * Math.sin((height - elbow) * 170) * bump(height, elbow, 0.045 * scale) * Math.cos(angle)),
    })
    mesh.sheet({
      ...cloth,
      joints,
      color: NAVY_DEEP,
      columns: 24,
      rows: 4,
      isClosed: true,
      surface: tubeSurface({ ...shape, fromHeight: wrist + 0.006 * scale, toHeight: cuffTop }, shoulderSpread, side, (angle, height) => fitted(angle, height) + 0.0042),
      thickness: 0.0038,
      rolled: ['bottom', 'top'],
    })
    mesh.sheet({
      joints,
      color: CREAM,
      fabric: 'poplin',
      columns: 24,
      rows: 3,
      isClosed: true,
      surface: tubeSurface({ ...shape, fromHeight: wrist - 0.007 * scale, toHeight: wrist + 0.05 * scale }, shoulderSpread, side, (angle, height) => fitted(angle, height) - 0.0035 - 0.0035 * smooth(height, wrist, wrist + 0.02 * scale)),
      thickness: 0.0022,
      rolled: ['bottom'],
    })
    const sign = sideSign(side)
    for (const height of [0.026, 0.056]) {
      const facing = new Vector3(sign * 0.82, 0, -0.57)
      const centre = new Vector3(sign * shoulderSpread, wrist + height * scale, 0).addScaledVector(facing, 0.0464 * scale)
      sewButton(mesh, { joints, color: BRASS, fabric: 'brass', centre, facing, radius: 0.007, height: 0.0042, isDomed: true })
    }
  }
}
