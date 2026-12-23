import { Vector3 } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import { FINGER_COUNT, KNUCKLES_PER_FINGER, knuckleSpots } from '../hands/handPlan'

export type Side = 'left' | 'right'

export const SIDES: readonly Side[] = ['left', 'right']
export const sideIndex = (side: Side) => (side === 'left' ? 0 : 1)
export const sideSign = (side: Side) => (side === 'left' ? 1 : -1)

export const BONE = { pelvis: 0, belly: 1, chest: 2, neck: 3, head: 4 } as const

export const ARM_BONE = {
  clavicle: 0,
  armRoot: 1,
  armMiddle: 2,
  armEnd: 3,
  elbow: 4,
  foreRoot: 5,
  foreMiddle: 6,
  foreEnd: 7,
  hand: 8,
  shoulder: 9,
  deltoid: 10,
  wrist: 11,
  fingers: 12,
} as const

export const LEG_BONE = { groin: 0, thigh: 1, knee: 2, shin: 3, foot: 4, toes: 5 } as const

const SPINE_SIZE = 5
const ARM_SIZE = ARM_BONE.fingers + FINGER_COUNT * KNUCKLES_PER_FINGER
const LEG_SIZE = 6

export const BONE_COUNT = SPINE_SIZE + ARM_SIZE * 2 + LEG_SIZE * 2

export const armBone = (side: Side, bone: number) => SPINE_SIZE + sideIndex(side) * ARM_SIZE + bone
export const legBone = (side: Side, bone: number) => SPINE_SIZE + ARM_SIZE * 2 + sideIndex(side) * LEG_SIZE + bone
export const fingerBone = (side: Side, finger: number, knuckle: number) => armBone(side, ARM_BONE.fingers + finger * KNUCKLES_PER_FINGER + knuckle)

export const handScale = (physique: Physique) => physique.scale * 1.055
export const NECK_BASE = 1.425
export const CLAVICLE_ROOT = { outward: 0.026, height: 1.398 }
export const BALL_AHEAD = 0.12

export function restPivots(physique: Physique) {
  const { scale, hip, knee, ankle, waist, neck, shoulder, hipSpread, shoulderSpread, upperArm, forearm } = physique
  const pivots = Array.from({ length: BONE_COUNT }, () => new Vector3())
  pivots[BONE.pelvis].set(0, hip, 0)
  pivots[BONE.belly].set(0, waist, 0)
  pivots[BONE.chest].set(0, waist, 0)
  pivots[BONE.neck].set(0, NECK_BASE * scale, 0)
  pivots[BONE.head].set(0, neck, 0)
  for (const side of SIDES) {
    const sign = sideSign(side)
    const elbow = shoulder - upperArm
    const wrist = elbow - forearm
    const outward = sign * shoulderSpread
    pivots[armBone(side, ARM_BONE.clavicle)].set(sign * CLAVICLE_ROOT.outward * scale, CLAVICLE_ROOT.height * scale, 0)
    for (const bone of [ARM_BONE.shoulder, ARM_BONE.deltoid, ARM_BONE.armRoot, ARM_BONE.armMiddle, ARM_BONE.armEnd]) pivots[armBone(side, bone)].set(outward, shoulder, 0)
    for (const bone of [ARM_BONE.elbow, ARM_BONE.foreRoot, ARM_BONE.foreMiddle, ARM_BONE.foreEnd]) pivots[armBone(side, bone)].set(outward, elbow, 0)
    for (const bone of [ARM_BONE.wrist, ARM_BONE.hand]) pivots[armBone(side, bone)].set(outward, wrist, 0)
    knuckleSpots.forEach((spots, finger) =>
      spots.slice(0, KNUCKLES_PER_FINGER).forEach((spot, knuckle) => {
        const size = handScale(physique)
        pivots[fingerBone(side, finger, knuckle)].set(outward + sign * spot[0] * size, wrist + spot[1] * size, spot[2] * size)
      })
    )
    const aside = sign * hipSpread
    pivots[legBone(side, LEG_BONE.groin)].set(aside, hip, 0)
    pivots[legBone(side, LEG_BONE.thigh)].set(aside, hip, 0)
    pivots[legBone(side, LEG_BONE.knee)].set(aside, knee, 0)
    pivots[legBone(side, LEG_BONE.shin)].set(aside, knee, 0)
    pivots[legBone(side, LEG_BONE.foot)].set(aside, ankle, 0)
    pivots[legBone(side, LEG_BONE.toes)].set(aside, 0.02 * scale, BALL_AHEAD * scale)
  }
  return pivots
}
