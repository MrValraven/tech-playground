import { Euler, Quaternion, Vector3 } from 'three'
import { randomBetween } from '../../../alfama-tram/random'
import { clamp, followShare, mix } from '../body/turning'
import type { Bearing } from './bearing'
import { Chance } from './chance'

const EYE_RATE = 42
const WIDEST_HEAD_TURN = 1.15
const EYE_TURN = 0.62
const EYE_TILT = 0.42
const LARGE_SHIFT = 0.3

const toward = new Vector3()
const inverse = new Quaternion()
const angles = new Euler(0, 0, 0, 'YXZ')

const yawOf = ({ x, z }: Vector3) => Math.atan2(x, z)
const pitchOf = ({ x, y, z }: Vector3) => -Math.atan2(y, Math.hypot(x, z))

export class Gaze {
  readonly headTurn = new Quaternion()
  eyeYaw = 0
  eyePitch = 0
  isShifting = false
  headTilt = 0
  private readonly chance: Chance
  private readonly point = new Vector3()
  private hasPoint = false
  private readonly restingYaw: number
  private readonly restingRoll: number
  private headShare = 0.7
  private yaw = 0
  private pitch = 0
  private yawSpeed = 0
  private pitchSpeed = 0
  private gazeYaw = 0
  private gazePitch = 0
  private untilSaccade = 0.6
  private saccadeYaw = 0
  private saccadePitch = 0

  constructor(seed: number, { headYaw, headRoll }: Bearing) {
    this.restingYaw = headYaw
    this.restingRoll = headRoll
    this.chance = new Chance(seed)
    this.reset()
  }

  reset() {
    this.chance.reset()
    this.hasPoint = false
    this.headShare = 0.7
    this.yaw = this.pitch = this.yawSpeed = this.pitchSpeed = 0
    this.gazeYaw = this.gazePitch = this.eyeYaw = this.eyePitch = 0
    this.saccadeYaw = this.saccadePitch = 0
    this.untilSaccade = 0.6
    this.headTilt = 0
    this.headTurn.identity()
  }

  get turnedYaw() {
    return this.yaw
  }

  get turnedPitch() {
    return this.pitch
  }

  lookAt(point: Vector3 | null, headShare: number) {
    this.hasPoint = point !== null
    if (point) this.point.copy(point)
    this.headShare = headShare
  }

  carry(offset: Vector3) {
    this.point.add(offset)
  }

  advance(chestTurn: Quaternion, figureHeadTurn: Quaternion, eyes: Vector3, frameTime: number) {
    inverse.copy(chestTurn).invert()
    angles.setFromQuaternion(this.headTurn.copy(inverse).multiply(figureHeadTurn))
    const baseYaw = angles.y
    const basePitch = angles.x
    const roll = angles.z
    let wantedYaw = baseYaw + this.restingYaw
    let wantedPitch = basePitch
    let gazeYaw = wantedYaw
    let gazePitch = basePitch
    if (this.hasPoint) {
      toward.copy(this.point).sub(eyes).applyQuaternion(inverse)
      gazeYaw = yawOf(toward)
      gazePitch = pitchOf(toward)
      wantedYaw = this.followed(baseYaw, gazeYaw, EYE_TURN, WIDEST_HEAD_TURN)
      wantedPitch = clamp(this.followed(basePitch, gazePitch, EYE_TILT, 0.75), -0.62, 0.72)
    }
    this.turnHead(wantedYaw - baseYaw, wantedPitch - basePitch, frameTime)
    angles.set(basePitch + this.pitch, baseYaw + this.yaw, roll + this.restingRoll - this.headTilt - this.yaw * 0.08, 'YXZ')
    this.headTurn.setFromEuler(angles)
    this.moveEyes(gazeYaw, gazePitch, frameTime)
  }

  private followed(base: number, gaze: number, eyeReach: number, furthest: number) {
    const shared = mix(base, gaze, this.headShare)
    const needed = clamp(shared, gaze - eyeReach, gaze + eyeReach)
    return clamp(needed, -furthest, furthest)
  }

  private turnHead(yaw: number, pitch: number, frameTime: number) {
    const distance = Math.hypot(yaw - this.yaw, pitch - this.pitch)
    const rate = mix(10.5, 7.5, clamp(distance / 0.9, 0, 1))
    this.yawSpeed += (rate * rate * (yaw - this.yaw) - 2 * rate * this.yawSpeed) * frameTime
    this.pitchSpeed += (rate * rate * (pitch - this.pitch) - 2 * rate * this.pitchSpeed) * frameTime
    this.yaw += this.yawSpeed * frameTime
    this.pitch += this.pitchSpeed * frameTime
  }

  private moveEyes(gazeYaw: number, gazePitch: number, frameTime: number) {
    this.untilSaccade -= frameTime
    if (this.untilSaccade < 0) {
      this.untilSaccade = randomBetween(this.chance.next, 0.35, 1.7)
      this.saccadeYaw = randomBetween(this.chance.next, -0.028, 0.028)
      this.saccadePitch = randomBetween(this.chance.next, -0.014, 0.014)
    }
    this.isShifting = Math.hypot(gazeYaw - this.gazeYaw, gazePitch - this.gazePitch) > LARGE_SHIFT
    const share = followShare(EYE_RATE, frameTime)
    this.gazeYaw += (gazeYaw + this.saccadeYaw - this.gazeYaw) * share
    this.gazePitch += (gazePitch + this.saccadePitch - this.gazePitch) * share
    toward.setFromSphericalCoords(1, Math.PI / 2 + this.gazePitch, this.gazeYaw).applyQuaternion(inverse.copy(this.headTurn).invert())
    this.eyeYaw = clamp(yawOf(toward), -EYE_TURN, EYE_TURN)
    this.eyePitch = clamp(pitchOf(toward), -EYE_TILT, EYE_TILT)
  }
}
