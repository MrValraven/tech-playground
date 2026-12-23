import { Quaternion, Vector3 } from 'three'
import type { JointFrames } from '../../../alfama-tram/people/jointFrames'
import { JOINT } from '../../../alfama-tram/people/physique'
import type { Bearing } from '../acting/bearing'
import type { Carriage } from '../acting/carriage'
import type { Bones } from './bones'
import { readJoint } from './figureReader'
import { HEAD_SETTLE } from './neckFit'
import { BONE, LEG_BONE, legBone, SIDES } from './skeleton'
import type { Side } from './skeleton'
import { turnAbout } from './turning'

export interface BreathShape {
  swell: number
  rise: number
}

const FIGURE_LEG = {
  left: { thigh: JOINT.leftThigh, shin: JOINT.leftShin, foot: JOINT.leftFoot },
  right: { thigh: JOINT.rightThigh, shin: JOINT.rightShin, foot: JOINT.rightFoot },
} as const

const FURTHEST_TOE_BEND = 0.95
const bent = new Quaternion()
const forward = new Vector3()
const unturned = new Quaternion()

export function poseTorso(bones: Bones, frames: JointFrames, { swell, rise }: BreathShape, { ribsTilt, ribsTwist }: Bearing, bearingShare: number) {
  const { turns, spots, sizes, pivots } = bones
  readJoint(frames, JOINT.hips, pivots[BONE.pelvis], turns[BONE.pelvis], spots[BONE.pelvis])
  readJoint(frames, JOINT.chest, pivots[BONE.chest], turns[BONE.chest], spots[BONE.chest])
  turns[BONE.chest].multiply(turnAbout(1, 0, 0, -rise * 0.05, bent))
  turns[BONE.chest].multiply(turnAbout(0, 0, 1, ribsTilt * bearingShare, bent)).multiply(turnAbout(0, 1, 0, ribsTwist * bearingShare, bent))
  sizes[BONE.chest].set(1 + swell * 0.016, 1 + rise * 0.012, 1 + swell * 0.05)
  spots[BONE.belly].copy(spots[BONE.chest])
  turns[BONE.belly].slerpQuaternions(turns[BONE.pelvis], turns[BONE.chest], 0.5)
  sizes[BONE.belly].set(1, 1, 1 - swell * 0.012)
}

const HIP_SHARE = 0.45
const HEAD_FOLLOWS = 0.35

export function bendTorso(bones: Bones, { forward: leaned, chestYaw, chestPitch }: Carriage, share: number, headTurn: Quaternion) {
  const { turns, spots } = bones
  const pelvis = turns[BONE.pelvis]
  const hipBend = turnAbout(1, 0, 0, leaned * HIP_SHARE, bent)
  forward.copy(spots[BONE.chest]).sub(spots[BONE.pelvis]).applyQuaternion(unturned.copy(pelvis).invert())
  pelvis.multiply(hipBend)
  spots[BONE.chest].copy(forward.applyQuaternion(pelvis)).add(spots[BONE.pelvis])
  turns[BONE.chest].multiply(turnAbout(1, 0, 0, leaned + chestPitch * share, bent)).multiply(turnAbout(0, 1, 0, chestYaw * share, bent))
  spots[BONE.belly].copy(spots[BONE.chest])
  turns[BONE.belly].slerpQuaternions(pelvis, turns[BONE.chest], 0.5)
  headTurn.multiply(turnAbout(1, 0, 0, leaned * HEAD_FOLLOWS, bent))
}

export function poseNeck(bones: Bones, headTurn: Quaternion, scale: number) {
  const { turns, spots } = bones
  turns[BONE.head].copy(turns[BONE.chest]).multiply(headTurn)
  bones.attach(BONE.neck, BONE.chest)
  turns[BONE.neck].slerpQuaternions(turns[BONE.chest], turns[BONE.head], 0.5)
  bones.attach(BONE.head, BONE.neck)
  spots[BONE.head].add(forward.set(0, -HEAD_SETTLE * scale, 0).applyQuaternion(turns[BONE.neck]))
}

function poseLeg(bones: Bones, frames: JointFrames, side: Side) {
  const { turns, spots, pivots } = bones
  const joints = FIGURE_LEG[side]
  const groin = legBone(side, LEG_BONE.groin)
  const thigh = legBone(side, LEG_BONE.thigh)
  const knee = legBone(side, LEG_BONE.knee)
  const shin = legBone(side, LEG_BONE.shin)
  const foot = legBone(side, LEG_BONE.foot)
  const toes = legBone(side, LEG_BONE.toes)
  readJoint(frames, joints.thigh, pivots[thigh], turns[thigh], spots[thigh])
  readJoint(frames, joints.shin, pivots[shin], turns[shin], spots[shin])
  readJoint(frames, joints.foot, pivots[foot], turns[foot], spots[foot])
  spots[groin].copy(spots[thigh])
  turns[groin].slerpQuaternions(turns[BONE.pelvis], turns[thigh], 0.5)
  spots[knee].copy(spots[shin])
  turns[knee].slerpQuaternions(turns[thigh], turns[shin], 0.5)
  const pitch = Math.asin(-Math.max(-1, Math.min(1, forward.set(0, 0, 1).applyQuaternion(turns[foot]).y)))
  turns[toes].copy(turns[foot]).multiply(turnAbout(1, 0, 0, -Math.min(FURTHEST_TOE_BEND, Math.max(0, pitch)), bent))
  bones.attach(toes, foot)
}

export function poseLegs(bones: Bones, frames: JointFrames) {
  for (const side of SIDES) poseLeg(bones, frames, side)
}
