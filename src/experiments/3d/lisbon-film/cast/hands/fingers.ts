import { Quaternion, Vector3 } from 'three'
import type { Bones } from '../body/bones'
import { ARM_BONE, armBone, fingerBone } from '../body/skeleton'
import type { Side } from '../body/skeleton'
import { turnAbout } from '../body/turning'
import { FINGER_COUNT, fingerPlans, KNUCKLES_PER_FINGER, THUMB_CURL } from './handPlan'
import { ANGLES_PER_FINGER, HAND_ANGLES, handPoses } from './handPoses'
import type { HandPose } from './handPoses'

const SETTLED = 4.7
const FINGER_DELAY = 0.09
const TUCKED_THUMB = 0.34

const curlAxes = fingerPlans.map(({ direction }, finger) => {
  const along = new Vector3(...direction)
  const inward = finger === 0 ? new Vector3(...THUMB_CURL) : new Vector3(-1, 0, 0)
  return along.cross(inward).normalize()
})

const spread = new Quaternion()
const sideways = new Quaternion()
const curl = new Quaternion()

export class Fingers {
  pinchShare = 0
  private readonly angles = new Float32Array(HAND_ANGLES)
  private readonly speeds = new Float32Array(HAND_ANGLES)
  private readonly wanted = new Float32Array(HAND_ANGLES)
  private readonly side: Side
  private wantedPinch = 0
  private thumbTuck = 0
  private wantedTuck = 0
  private rate = SETTLED / 0.35
  private elapsed = 0

  constructor(side: Side) {
    this.side = side
    this.reset()
  }

  reset() {
    this.angles.set(handPoses.relaxed)
    this.wanted.set(handPoses.relaxed)
    this.speeds.fill(0)
    this.pinchShare = 0
    this.wantedPinch = 0
    this.thumbTuck = this.wantedTuck = 0
    this.elapsed = 0
  }

  take(pose: HandPose, share: number, seconds: number) {
    const shape = handPoses[pose]
    for (let slot = 0; slot < HAND_ANGLES; slot++) this.wanted[slot] = handPoses.relaxed[slot] + (shape[slot] - handPoses.relaxed[slot]) * share
    this.wantedPinch = pose === 'pinch' ? share : 0
    this.wantedTuck = pose === 'rest' ? share : 0
    this.rate = SETTLED / Math.max(0.02, seconds)
  }

  advance(frameTime: number) {
    this.elapsed += frameTime
    const { angles, speeds, wanted } = this
    for (let slot = 0; slot < HAND_ANGLES; slot++) {
      const finger = Math.floor(slot / ANGLES_PER_FINGER)
      const rate = this.rate / (1 + finger * FINGER_DELAY)
      const offset = angles[slot] - wanted[slot]
      const push = (speeds[slot] + rate * offset) * frameTime
      const decay = Math.exp(-rate * frameTime)
      speeds[slot] = (speeds[slot] - rate * push) * decay
      angles[slot] = wanted[slot] + (offset + push) * decay
    }
    this.pinchShare += (this.wantedPinch - this.pinchShare) * (1 - Math.exp(-this.rate * 0.6 * frameTime))
    this.thumbTuck += (this.wantedTuck - this.thumbTuck) * (1 - Math.exp(-this.rate * 0.6 * frameTime))
  }

  pose(bones: Bones, handTurn: Quaternion, sign: number, pressure = 0) {
    const { angles, elapsed } = this
    for (let finger = 0; finger < FINGER_COUNT; finger++) {
      const axis = curlAxes[finger]
      const start = finger * ANGLES_PER_FINGER
      const stir = Math.sin(elapsed * 0.9 + finger * 1.7) * 0.012 + pressure * (0.7 + 0.15 * finger)
      let parent = armBone(this.side, ARM_BONE.hand)
      for (let knuckle = 0; knuckle < KNUCKLES_PER_FINGER; knuckle++) {
        const bone = fingerBone(this.side, finger, knuckle)
        turnAbout(axis.x, axis.y * sign, axis.z * sign, angles[start + 1 + knuckle] + stir, curl)
        if (knuckle === 0) {
          if (finger === 0) turnAbout(1, 0, 0, this.thumbTuck * TUCKED_THUMB, spread).multiply(turnAbout(0, 1, 0, -sign * angles[start], sideways))
          else turnAbout(1, 0, 0, -angles[start], spread)
          bones.turns[bone].copy(handTurn).multiply(spread).multiply(curl)
        } else bones.turns[bone].copy(bones.turns[parent]).multiply(curl)
        bones.attach(bone, parent)
        parent = bone
      }
    }
  }
}
