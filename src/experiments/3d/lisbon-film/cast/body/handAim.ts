import { Quaternion, Vector3 } from 'three'
import { anyAcross, clamp, followShare, mix, removeAlong, turnFromAxes } from './turning'

const FURTHEST_BEND = 1.1
const PRESSED_BEND = 1.42
const TURNING_RATE = 9
const PRESSING_RATE = 14
const UPWARD = new Vector3(0, 1, 0)

class EasedDirection {
  readonly direction = new Vector3(0, -1, 0)
  share = 0
  private readonly wanted = new Vector3()
  private isWanted = false

  reset() {
    this.share = 0
    this.isWanted = false
  }

  aim(direction: Vector3 | null) {
    this.isWanted = direction !== null
    if (!direction) return
    this.wanted.copy(direction).normalize()
    if (this.share < 0.01) this.direction.copy(this.wanted)
  }

  advance(frameTime: number) {
    const share = followShare(TURNING_RATE, frameTime)
    this.share += ((this.isWanted ? 1 : 0) - this.share) * share
    if (this.isWanted) this.direction.lerp(this.wanted, share).normalize()
  }
}

const intoSurface = new Vector3()
const fingers = new Vector3()
const facing = new Vector3()
const natural = new Vector3()
const across = new Vector3()

export class HandAim {
  readonly palm = new EasedDirection()
  readonly fingers = new EasedDirection()
  private isOffering = false
  private isPressing = false
  pressed = 0

  reset() {
    this.palm.reset()
    this.isOffering = this.isPressing = false
    this.pressed = 0
    this.fingers.reset()
  }

  turnPalm(direction: Vector3 | null) {
    if (this.isPressing) return
    this.isOffering = false
    this.palm.aim(direction)
  }

  press(outward: Vector3 | null) {
    const wasPressing = this.isPressing
    this.isPressing = outward !== null
    if (outward) this.palm.aim(intoSurface.copy(outward).negate())
    else if (wasPressing) this.palm.aim(null)
  }

  offer(isOffered: boolean) {
    if (isOffered === this.isOffering || this.isPressing) return
    this.isOffering = isOffered
    this.palm.aim(isOffered ? UPWARD : null)
  }

  advance(frameTime: number) {
    this.palm.advance(frameTime)
    this.pressed += ((this.isPressing ? 1 : 0) - this.pressed) * followShare(PRESSING_RATE, frameTime)
    this.fingers.advance(frameTime)
  }

  orient(forearm: Vector3, sign: number, turn: Quaternion) {
    const { palm, fingers: pointed } = this
    if (palm.share < 0.001 && pointed.share < 0.001) return
    fingers.set(0, -1, 0).applyQuaternion(turn)
    facing.set(-sign, 0, 0).applyQuaternion(turn)
    const upright = palm.share * (1 - pointed.share)
    if (upright > 0) {
      natural.copy(forearm)
      removeAlong(natural, palm.direction)
      if (natural.lengthSq() < 0.02) anyAcross(palm.direction, natural)
      fingers.lerp(natural.normalize(), upright)
    }
    fingers.lerp(pointed.direction, pointed.share).normalize()
    const furthest = mix(FURTHEST_BEND, PRESSED_BEND, this.pressed)
    const bend = Math.acos(clamp(fingers.dot(forearm), -1, 1))
    if (bend > furthest) {
      removeAlong(fingers, forearm).normalize()
      fingers.multiplyScalar(Math.sin(furthest)).addScaledVector(forearm, Math.cos(furthest))
    }
    facing.lerp(palm.direction, palm.share)
    removeAlong(facing, fingers)
    if (facing.lengthSq() < 0.0004) anyAcross(fingers, facing)
    across.copy(facing.normalize()).multiplyScalar(-sign)
    turnFromAxes(across, fingers.negate(), turn)
  }
}
