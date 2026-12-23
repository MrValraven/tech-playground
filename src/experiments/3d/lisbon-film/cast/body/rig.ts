import { Quaternion, Vector3 } from 'three'
import type { Figure } from '../../../alfama-tram/people/figure'
import { POSE } from '../../../alfama-tram/people/figure'
import { JointFrames } from '../../../alfama-tram/people/jointFrames'
import { JOINT } from '../../../alfama-tram/people/physique'
import type { Physique } from '../../../alfama-tram/people/physique'
import { DANCING_SHARE } from '../acting/bearing'
import type { Bearing } from '../acting/bearing'
import type { Breathing } from '../acting/breathing'
import { hurryOf, paceOf } from '../acting/carriage'
import type { Carriage } from '../acting/carriage'
import type { Gaze } from '../acting/gaze'
import { Arm } from './arm'
import { Bones } from './bones'
import { createColliders } from './colliders'
import { readJoint } from './figureReader'
import { ARM_BONE, armBone, BONE, sideIndex, SIDES, sideSign } from './skeleton'
import type { Side } from './skeleton'
import { bendTorso, poseLegs, poseNeck, poseTorso } from './torsoAndLegs'
import { smooth } from './turning'

const FIGURE_ARM = {
  left: { upper: JOINT.leftUpperArm, lower: JOINT.leftForearm, hold: POSE.leftHold },
  right: { upper: JOINT.rightUpperArm, lower: JOINT.rightForearm, hold: POSE.rightHold },
} as const

const HELD_IN_FRONT = 0.42
const HELD_BEHIND = 0.2

const headTurn = new Quaternion()
const upperTurn = new Quaternion()
const lowerTurn = new Quaternion()
const shoulderSpot = new Vector3()
const elbowSpot = new Vector3()
const headSpot = new Vector3()
const freePalm = new Vector3()
const wantedPalm = new Vector3()
const eyes = new Vector3()
const ahead = new Vector3()
const swing = new Vector3()
const carriedPivot = new Vector3()
const armRoom = new Vector3()
const carriedShoulder = new Vector3()

export class Rig {
  readonly frames = new JointFrames(1)
  readonly bones: Bones
  readonly arms: Record<Side, Arm>
  readonly colliders: ReturnType<typeof createColliders>
  readonly eyeRest: Vector3
  private readonly bearing: Bearing

  constructor(physique: Physique, eyeRest: Vector3, bearing: Bearing) {
    this.bearing = bearing
    this.bones = new Bones(physique)
    this.arms = { left: new Arm('left', physique), right: new Arm('right', physique) }
    this.colliders = createColliders(physique, this.bones)
    this.eyeRest = eyeRest
  }

  reset() {
    this.bones.reset()
    this.arms.left.reset()
    this.arms.right.reset()
    this.frames.hide(0)
  }

  pose(figure: Figure, breathing: Breathing, gaze: Gaze, carriage: Carriage, frameTime: number) {
    const { bones, frames, bearing } = this
    const bearingShare = figure.footing === 'choreographed' ? DANCING_SHARE : 1
    poseTorso(bones, frames, breathing, bearing, bearingShare)
    readJoint(frames, JOINT.head, bones.pivots[BONE.head], headTurn, headSpot)
    bendTorso(bones, carriage, bearingShare, headTurn)
    bones.carry(BONE.head, this.eyeRest, eyes)
    gaze.advance(bones.turns[BONE.chest], headTurn, eyes, frameTime)
    poseNeck(bones, gaze.headTurn, figure.physique.scale)
    poseLegs(bones, frames)
    this.arms.left.breath = this.arms.right.breath = breathing.rise
    for (const side of SIDES) this.poseArm(figure, side, breathing.rise * 0.2 - bearing.shoulderDrop[side] * bearingShare, frameTime)
    this.colliders.update()
  }

  private poseArm(figure: Figure, side: Side, lift: number, frameTime: number) {
    const { bones, frames } = this
    const joints = FIGURE_ARM[side]
    readJoint(frames, joints.upper, bones.pivots[armBone(side, ARM_BONE.armRoot)], upperTurn, shoulderSpot)
    readJoint(frames, joints.lower, bones.pivots[armBone(side, ARM_BONE.foreRoot)], lowerTurn, elbowSpot)
    const hand = figure.hands[sideIndex(side)]
    freePalm.set(hand.x, hand.y, hand.z)
    const held = smooth(figure.shown[joints.hold], 0.85, 1)
    const armRoot = bones.pivots[armBone(side, ARM_BONE.armRoot)]
    freePalm.addScaledVector(carriedShoulder.copy(bones.carry(BONE.chest, armRoot, carriedPivot)).sub(shoulderSpot), 1 - figure.shown[joints.hold])
    freePalm.addScaledVector(armRoom.set(sideSign(side), 0, 0).applyQuaternion(bones.turns[BONE.chest]), this.bearing.armRoom * (1 - figure.shown[joints.hold]))
    this.holdSwingIn(hurryOf(figure) * (1 - figure.shown[joints.hold]))
    if (held > 0) freePalm.lerp(this.unlimitedPalm(figure, joints.hold), held)
    this.arms[side].swingShare = smooth(paceOf(figure), 0.3, 1.1) * (1 - figure.shown[joints.hold])
    this.arms[side].pose(bones, freePalm, elbowSpot, shoulderSpot, upperTurn, lift, frameTime)
  }

  private holdSwingIn(hurry: number) {
    if (hurry === 0) return
    ahead.set(0, 0, 1).applyQuaternion(this.bones.turns[BONE.chest])
    const swung = swing.copy(freePalm).sub(carriedPivot).dot(ahead)
    freePalm.addScaledVector(ahead, -swung * hurry * (swung > 0 ? HELD_IN_FRONT : HELD_BEHIND))
  }

  private unlimitedPalm(figure: Figure, hold: number) {
    const { shown, x, z, heading, dip } = figure
    const cosine = Math.cos(heading)
    const sine = Math.sin(heading)
    const aside = shown[hold + 1]
    const forward = shown[hold + 3]
    return wantedPalm.set(x + cosine * aside + sine * forward, figure['bodyLevel'] - dip + shown[hold + 2], z - sine * aside + cosine * forward)
  }

  dispose() {
    this.frames.dispose()
    this.bones.dispose()
  }
}
