import { Vector3 } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import { createCelesteShapes } from '../../cast/body/celeste/celesteShapes'
import { measureNeck } from '../../cast/body/neckFit'
import { ARM_BONE, armBone, BONE, SIDES } from '../../cast/body/skeleton'
import type { Side } from '../../cast/body/skeleton'
import { bump, curveThrough } from '../../cast/body/tailoring/curves'
import { GarmentMesh } from '../../cast/body/tailoring/garmentMesh'
import type { ClothFinish, LayeredShape } from '../../cast/body/tailoring/garmentMesh'
import { armInfluence, onlyBone, torsoInfluence } from '../../cast/body/tailoring/influences'
import type { InfluenceAt } from '../../cast/body/tailoring/influences'
import type { TorsoShape } from '../../cast/body/tailoring/torsoShape'
import { armholeTuck, createTubeShape, tubeSurface } from '../../cast/body/tailoring/tubes'
import type { TubeKnots } from '../../cast/body/tailoring/tubes'
import { mix, smooth } from '../../cast/body/turning'
import type { YoungLook } from './youngPlans'

const FULL_TURN = Math.PI * 2
const WAIST = 1.05
const HEM = 0.42
const HAND_ENDS = 0.004

type SolidFinish = Parameters<GarmentMesh['solid']> extends [LayeredShape, ...infer Finish] ? Finish : never

export interface Swing {
  towards: number
  reach: number
}

const neckline = curveThrough([[0, 1.292], [0.3, 1.3], [0.62, 1.345], [0.9, 1.408], [1.25, 1.432], [1.75, 1.432], [2.3, 1.412], [Math.PI, 1.378]])
const fromFront = (angle: number) => Math.min(angle, FULL_TURN - angle)

function bareArmKnots({ shoulder, upperArm, forearm, scale }: Physique): TubeKnots {
  const joint = shoulder / scale
  const elbow = joint - upperArm / scale
  const wrist = elbow - forearm / scale
  const outline = [
    [wrist - 0.012, 0.0122, 0.0225],
    [wrist, 0.0142, 0.0256],
    [wrist + 0.02, 0.0162, 0.0268],
    [wrist + 0.05, 0.0195, 0.0272],
    [wrist + 0.09, 0.0258, 0.03],
    [elbow - 0.06, 0.0335, 0.0365],
    [elbow, 0.0335, 0.0365],
    [elbow + 0.06, 0.0345, 0.038],
    [joint - 0.12, 0.0395, 0.0435],
    [joint - 0.05, 0.0485, 0.052],
    [joint - 0.01, 0.0495, 0.0525],
    [joint + 0.012, 0.0465, 0.0495],
    [joint + 0.028, 0.035, 0.037],
    [joint + 0.037, 0.02, 0.022],
    [joint + 0.04, 0.001, 0.001],
  ] as const
  return {
    side: outline.map(([height, side]) => [height, side] as const),
    front: outline.map(([height, , front]) => [height, front] as const),
    inward: [[wrist - 0.012, 0], [joint - 0.06, 0], [joint, 0.006], [joint + 0.03, 0.013], [joint + 0.04, 0.015]],
  }
}

function bareArmInfluence(physique: Physique, side: Side): InfluenceAt {
  const { shoulder, upperArm, forearm, scale } = physique
  const wrist = shoulder - upperArm - forearm
  const arm = armInfluence(physique, side)
  const hand = armBone(side, ARM_BONE.hand)
  return (x, y, z) => {
    const handShare = 1 - smooth(y, wrist - 0.008 * scale, wrist + 0.045 * scale)
    if (handShare <= 0) return arm(x, y, z)
    return [...arm(x, y, z).map(([bone, share]) => [bone, share * (1 - handShare)] as const), [hand, handShare]]
  }
}

export class BareArmGarments extends GarmentMesh {
  override solid(shape: LayeredShape, ...finish: SolidFinish) {
    const isSleeved = (corner: number) => shape.positions[corner * 3 + 1] > HAND_ENDS
    const trimmed = (indices: ArrayLike<number>) => {
      const kept: number[] = []
      for (let corner = 0; corner < indices.length; corner += 3) {
        const corners = [indices[corner], indices[corner + 1], indices[corner + 2]]
        if (!corners.every(isSleeved)) kept.push(...corners)
      }
      return kept
    }
    super.solid({ ...shape, indices: trimmed(shape.indices), outline: trimmed(shape.outline), closeIndices: shape.closeIndices && trimmed(shape.closeIndices) }, ...finish)
  }
}

function bareSkin(mesh: GarmentMesh, { physique, plan }: YoungLook, body: TorsoShape) {
  const { scale, shoulderSpread } = physique
  const finish = { color: plan.tones.skin, fabric: 'skin' } as const
  mesh.sheet({
    ...finish,
    joints: torsoInfluence(physique, false),
    columns: 80,
    rows: 34,
    isClosed: true,
    shade: (_across, along) => mix(1, 0.72, smooth(along, 0.88, 1)),
    surface: (across, along, target) => {
      const angle = across * FULL_TURN
      const height = mix(1.2, 1.468, along)
      const collarbone = 0.0032 * bump(height, 1.4 - 0.006 * Math.cos(angle * 2), 0.011) * bump(fromFront(angle), 0.75, 0.42)
      return body(angle, height * scale, (collarbone - 0.004 - 0.004 * smooth(along, 0.9, 1)) * scale, target)
    },
  })
  const arm = createTubeShape(scale, bareArmKnots(physique))
  const tucked = armholeTuck(physique, 0.05)
  for (const side of SIDES) {
    mesh.sheet({ ...finish, joints: bareArmInfluence(physique, side), columns: 30, rows: 60, isClosed: true, surface: tubeSurface(arm, shoulderSpread, side, tucked) })
  }
}

function sewPuffedSleeves(mesh: GarmentMesh, physique: Physique, cloth: Omit<ClothFinish, 'joints'>) {
  const joint = physique.shoulder / physique.scale
  const side = [
    [joint - 0.15, 0.047],
    [joint - 0.138, 0.052],
    [joint - 0.1, 0.074],
    [joint - 0.05, 0.079],
    [joint - 0.005, 0.071],
    [joint + 0.022, 0.054],
    [joint + 0.038, 0.031],
    [joint + 0.043, 0.002],
  ] as const
  const shape = createTubeShape(physique.scale, { side, front: side.map(([height, reach]) => [height, reach * 1.05] as const), inward: [[joint - 0.06, 0], [joint, 0.007], [joint + 0.043, 0.017]] })
  const tucked = armholeTuck(physique, 0.055)
  for (const arm of SIDES) {
    mesh.sheet({
      ...cloth,
      joints: armInfluence(physique, arm),
      columns: 96,
      rows: 34,
      isClosed: true,
      surface: tubeSurface(shape, physique.shoulderSpread, arm, (angle, height) => {
        const gathers = 0.0032 * Math.sin(angle * 17 + 1.3 * Math.sin(angle * 3)) * (0.35 + bump(height, (joint - 0.13) * physique.scale, 0.03) + bump(height, (joint + 0.02) * physique.scale, 0.03))
        return tucked(angle, height) + gathers
      }),
      thickness: 0.0035,
      rolled: ['bottom'],
    })
  }
}

function sewSkirt(mesh: GarmentMesh, { scale, girth }: Physique, cloth: Omit<ClothFinish, 'joints'>, body: TorsoShape, { towards, reach }: Swing) {
  const width = curveThrough([[HEM, 0.43], [0.6, 0.355], [0.78, 0.268], [0.9, 0.206], [0.98, 0.172], [WAIST, 0.146]])
  const waistline = new Vector3()
  mesh.sheet({
    ...cloth,
    joints: onlyBone(BONE.pelvis),
    columns: 220,
    rows: 48,
    isClosed: true,
    isOutlined: true,
    shade: (across, along) => 1 - 0.3 * (1 - along) ** 0.5 * (0.5 - 0.5 * Math.sin(across * FULL_TURN * 13 + 0.8 * Math.sin(across * FULL_TURN * 3))),
    surface: (across, along, target) => {
      const angle = across * FULL_TURN
      const height = mix(HEM, WAIST, along)
      const loose = 1 - smooth(height, 0.8, WAIST)
      const folds = 0.022 * Math.sin(angle * 13 + 0.8 * Math.sin(angle * 3)) * (0.2 + loose) + 0.008 * loose * Math.sin(angle * 23 + 2)
      const gathers = 0.0025 * Math.sin(angle * 46) * bump(height, WAIST - 0.09, 0.05)
      const drop = WAIST - height
      const flying = reach * drop ** 1.6
      const across3d = (width(height) + folds * smooth(drop, 0.01, 0.2) + gathers) * girth
      target.set(Math.sin(angle) * across3d + Math.sin(towards) * flying, height * scale, Math.cos(angle) * across3d * 0.86 + Math.cos(towards) * flying)
      return target.lerp(body(angle, height * scale, 0.004, waistline), smooth(height, WAIST - 0.045, WAIST))
    },
  })
}

export function dressForSummer(mesh: GarmentMesh, look: YoungLook, swing: Swing) {
  const { physique, plan, dress } = look
  const { scale } = physique
  const { bodice } = createCelesteShapes(physique, measureNeck(physique, plan))
  const joints = torsoInfluence(physique, false)
  const cloth = { color: dress.cloth, fabric: dress.fabric, crease: 0.35 }
  bareSkin(mesh, look, bodice)
  mesh.sheet({
    ...cloth,
    joints,
    columns: 96,
    rows: 40,
    isClosed: true,
    crease: (_across, along) => 0.3 + 0.55 * bump(along, 0.12, 0.12),
    drape: 0.25,
    surface: (across, along, target) => {
      const angle = across * FULL_TURN
      return bodice(angle, mix(0.99, neckline(fromFront(angle)), along) * scale, 0.0015, target)
    },
    thickness: 0.0045,
    rolled: ['top'],
  })
  if (dress.sleeve === 'puffed') sewPuffedSleeves(mesh, physique, cloth)
  sewSkirt(mesh, physique, { ...cloth, drape: 0.6 }, bodice, swing)
  mesh.sheet({
    joints,
    color: dress.sash,
    fabric: 'silk',
    columns: 72,
    rows: 8,
    isClosed: true,
    surface: (across, along, target) => bodice(across * FULL_TURN, mix(1.026, 1.078, along) * scale, 0.0085 + 0.0009 * Math.sin(along * Math.PI * 5), target),
    thickness: 0.002,
    rolled: ['top', 'bottom'],
  })
}
