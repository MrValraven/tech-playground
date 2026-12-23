import { Quaternion, Vector3 } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import { FINGER, fingerPlans, PALM_CENTRE } from '../hands/handPlan'
import { Fingers } from '../hands/fingers'
import type { Bones } from './bones'
import { HandAim } from './handAim'
import { Reaching } from './reaching'
import type { Contact } from './reaching'
import { ARM_BONE, armBone, BONE, fingerBone, handScale, sideSign } from './skeleton'
import type { Side } from './skeleton'
import { clamp, mix, removeAlong, smooth, turnAbout, turnFromAxes } from './turning'

const DOWN = new Vector3(0, -1, 0)
const REACH_PASSES = 3
const APPROACH = 0.11
const BREATH_PRESSURE = 0.045
const GRASP_CENTRE = new Vector3(-0.034, -0.078, 0.006)

const target = new Vector3()
const wrist = new Vector3()
const contactOffset = new Vector3()
const touching = new Vector3()
const along = new Vector3()
const pole = new Vector3()
const shoulderSide = new Vector3()
const elbowSpot = new Vector3()
const hinge = new Vector3()
const upward = new Vector3()
const segment = new Vector3()
const local = new Vector3()
const halfway = new Vector3()
const tip = new Vector3()
const turn = new Quaternion()
const twistTurn = new Quaternion()

export class Arm {
  readonly reaching = new Reaching()
  readonly aim = new HandAim()
  readonly fingers: Fingers
  shoulderLift = 0
  swingShare = 0
  breath = 0
  private readonly side: Side
  private readonly sign: number
  private readonly physique: Physique
  private readonly size: number
  private readonly resting: Vector3
  private readonly settling: Quaternion
  private readonly palmRest: Vector3
  private readonly graspRest = new Vector3()

  constructor(side: Side, physique: Physique) {
    this.side = side
    this.sign = sideSign(side)
    this.physique = physique
    this.size = handScale(physique)
    this.fingers = new Fingers(side)
    this.resting = new Vector3(this.sign * 0.55, -0.45, 0.7).normalize()
    this.settling = new Quaternion().setFromUnitVectors(DOWN, this.resting)
    this.palmRest = new Vector3(this.sign * PALM_CENTRE[0], PALM_CENTRE[1], PALM_CENTRE[2]).multiplyScalar(this.size)
  }

  reset() {
    this.reaching.reset()
    this.aim.reset()
    this.fingers.reset()
    this.shoulderLift = this.swingShare = this.breath = 0
  }

  private bone(name: keyof typeof ARM_BONE) {
    return armBone(this.side, ARM_BONE[name])
  }

  pose(bones: Bones, freePalm: Vector3, figureElbow: Vector3, figureShoulder: Vector3, figureUpperTurn: Quaternion, lift: number, frameTime: number) {
    const { reaching, aim, physique, sign } = this
    reaching.advance(frameTime)
    aim.advance(frameTime)
    const hand = this.bone('hand')
    const handTurn = bones.turns[hand]
    pole.copy(figureElbow).sub(figureShoulder)
    shoulderSide.set(0, 0, -0.03).applyQuaternion(figureUpperTurn)
    this.raiseShoulder(bones, freePalm, lift)
    this.contactRest(bones, reaching.contact, touching).sub(this.palmRest)
    for (let pass = 0; pass < REACH_PASSES; pass++) {
      this.findTarget(freePalm, handTurn)
      wrist.copy(target).sub(contactOffset.copy(this.palmRest).applyQuaternion(handTurn))
      this.bend(bones)
      this.turnHand(bones, handTurn)
    }
    bones.spots[hand].copy(bones.spots[this.bone('foreRoot')]).addScaledVector(segment, physique.forearm)
    bones.spots[this.bone('wrist')].copy(bones.spots[hand])
    this.spreadTwist(bones, handTurn)
    this.fingers.advance(frameTime)
    this.fingers.pose(bones, handTurn, sign, this.breath * BREATH_PRESSURE * aim.pressed)
  }

  private raiseShoulder(bones: Bones, freePalm: Vector3, lift: number) {
    const { physique, reaching, sign } = this
    const chestTurn = bones.turns[BONE.chest]
    const clavicle = this.bone('clavicle')
    target.lerpVectors(freePalm, reaching.spot, reaching.easedShare)
    bones.carry(BONE.chest, bones.pivots[this.bone('armRoot')], along)
    local.copy(target).sub(along)
    const reach = local.length() / (physique.upperArm + physique.reach)
    local.applyQuaternion(turn.copy(chestTurn).invert()).normalize()
    const raised = smooth(local.y, -0.35, 0.95)
    const stretched = smooth(reach, 0.82, 1.02)
    const forward = Math.max(0, local.z) * stretched * 0.2
    this.shoulderLift = raised * (0.34 + 0.16 * stretched) + lift
    turnAbout(0, 0, 1, sign * this.shoulderLift, turn).multiply(turnAbout(0, 1, 0, -sign * forward, twistTurn))
    bones.turns[clavicle].copy(chestTurn).multiply(turn)
    bones.attach(clavicle, BONE.chest)
    for (const name of ['shoulder', 'deltoid', 'armRoot', 'armMiddle', 'armEnd'] as const) bones.attach(this.bone(name), clavicle)
  }

  private findTarget(freePalm: Vector3, handTurn: Quaternion) {
    const { reaching, aim } = this
    const share = reaching.easedShare
    target.copy(freePalm)
    if (share < 0.0001) return
    contactOffset.copy(touching).applyQuaternion(handTurn)
    target.lerp(contactOffset.negate().add(reaching.spot), share)
    target.addScaledVector(aim.palm.direction, -APPROACH * aim.pressed * reaching.onTheWay)
  }

  contactRest(bones: Bones, contact: Contact, result: Vector3) {
    if (contact === 'palm') return result.copy(this.palmRest)
    const hand = this.bone('hand')
    if (contact === 'fingertips') this.fingertip(bones, FINGER.middle, result)
    else {
      this.graspRest.copy(GRASP_CENTRE).multiplyScalar(this.size)
      this.graspRest.x *= this.sign
      const pinching = this.fingers.pinchShare
      if (pinching < 0.001) return result.copy(this.graspRest)
      this.fingertip(bones, FINGER.thumb, tip)
      this.fingertip(bones, FINGER.index, result).add(tip).multiplyScalar(0.5)
      result.sub(bones.spots[hand]).applyQuaternion(turn.copy(bones.turns[hand]).invert())
      return result.lerp(this.graspRest, 1 - pinching)
    }
    return result.sub(bones.spots[hand]).applyQuaternion(turn.copy(bones.turns[hand]).invert())
  }

  fingertip(bones: Bones, finger: number, result: Vector3) {
    const bone = fingerBone(this.side, finger, 2)
    const { direction, lengths, radii } = fingerPlans[finger]
    const reach = (lengths[2] - radii[3] * 0.35) * this.size
    result.set(this.sign * direction[0], direction[1], direction[2]).multiplyScalar(reach)
    return result.applyQuaternion(bones.turns[bone]).add(bones.spots[bone])
  }

  private bend(bones: Bones) {
    const { upperArm, forearm } = this.physique
    const shoulder = bones.spots[this.bone('armRoot')]
    along.copy(wrist).sub(shoulder)
    const wanted = Math.max(0.0001, along.length())
    along.divideScalar(wanted)
    const distance = clamp(wanted, Math.abs(upperArm - forearm) + 0.05, (upperArm + forearm) * 0.9992)
    segment.copy(pole)
    removeAlong(segment, along).add(removeAlong(local.copy(shoulderSide), along)).normalize()
    const reach = (upperArm * upperArm - forearm * forearm + distance * distance) / (2 * distance)
    const rise = Math.sqrt(Math.max(0, upperArm * upperArm - reach * reach))
    hinge.crossVectors(along, segment).normalize()
    elbowSpot.copy(shoulder).addScaledVector(along, reach).addScaledVector(segment, rise)
    segment.copy(elbowSpot).sub(shoulder).normalize()
    turnFromAxes(hinge, upward.copy(segment).negate(), bones.turns[this.bone('armEnd')])
    const clavicleTurn = bones.turns[this.bone('clavicle')]
    local.copy(segment).applyQuaternion(turn.copy(clavicleTurn).invert())
    twistTurn.setFromUnitVectors(this.resting, local).multiply(this.settling)
    bones.turns[this.bone('armRoot')].copy(clavicleTurn).multiply(twistTurn)
    halfway.copy(DOWN).add(local).addScaledVector(this.resting, 0.3 * (1 - DOWN.dot(local))).normalize()
    bones.turns[this.bone('shoulder')].copy(clavicleTurn).multiply(turn.setFromUnitVectors(DOWN, halfway))
    segment.copy(shoulder).addScaledVector(along, distance).sub(elbowSpot).normalize()
    turnFromAxes(hinge, upward.copy(segment).negate(), bones.turns[this.bone('foreRoot')])
    for (const name of ['elbow', 'foreRoot', 'foreMiddle', 'foreEnd'] as const) bones.spots[this.bone(name)].copy(elbowSpot)
  }

  private turnHand(bones: Bones, handTurn: Quaternion) {
    const foreRoot = bones.turns[this.bone('foreRoot')]
    const straight = clamp(1 - bones.turns[this.bone('armEnd')].angleTo(foreRoot) / 1.6, 0, 1)
    const straightness = mix(straight, 1, this.swingShare * (1 - this.reaching.easedShare))
    const rolled = -this.sign * mix(0.8, 0.22, straightness)
    handTurn.copy(foreRoot).multiply(turnAbout(0, 1, 0, rolled, twistTurn)).multiply(turnAbout(0, 0, 1, -this.sign * mix(-0.1, 0.07, straightness), turn))
    this.aim.orient(segment, this.sign, handTurn)
  }

  private spreadTwist(bones: Bones, handTurn: Quaternion) {
    const { turns } = bones
    const foreRoot = turns[this.bone('foreRoot')]
    const armEnd = turns[this.bone('armEnd')]
    turns[this.bone('armMiddle')].slerpQuaternions(turns[this.bone('armRoot')], armEnd, 0.5)
    turns[this.bone('deltoid')].slerpQuaternions(turns[this.bone('shoulder')], turns[this.bone('armRoot')], 0.5)
    turns[this.bone('elbow')].slerpQuaternions(armEnd, foreRoot, 0.5)
    turn.copy(foreRoot).invert().multiply(handTurn)
    let twist = 2 * Math.atan2(turn.y, turn.w)
    if (twist > Math.PI) twist -= Math.PI * 2
    if (twist < -Math.PI) twist += Math.PI * 2
    turns[this.bone('foreMiddle')].copy(foreRoot).multiply(turnAbout(0, 1, 0, twist * 0.5, twistTurn))
    turns[this.bone('foreEnd')].copy(foreRoot).multiply(turnAbout(0, 1, 0, twist, twistTurn))
    turns[this.bone('wrist')].slerpQuaternions(turns[this.bone('foreEnd')], handTurn, 0.5)
  }
}
