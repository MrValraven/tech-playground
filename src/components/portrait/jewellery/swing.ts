import { MathUtils, Matrix4, Vector3 } from 'three'
import { breezeUniforms } from '../figure/breeze'

const GRAVITY = 46
const DAMPING = 2.1
const TWIST_PULL = 15
const TWIST_DAMPING = 1.3
const SPEED_SMOOTHING = 14
const LONGEST_STEP = 1 / 120
const LARGEST_TILT = 0.55

export interface Swing {
  tiltX: number
  tiltZ: number
  speedX: number
  speedZ: number
  twist: number
  twistSpeed: number
  pivotX: number
  pivotZ: number
  pivotSpeedX: number
  pivotSpeedZ: number
  isAwake: boolean
}

export function createSwing(): Swing {
  return {
    tiltX: 0, tiltZ: 0, speedX: 0, speedZ: 0, twist: 0, twistSpeed: 0,
    pivotX: 0, pivotZ: 0, pivotSpeedX: 0, pivotSpeedZ: 0, isAwake: false,
  }
}

interface SwingDrive {
  pivot: Vector3
  length: number
  facing: number
  phase: number
  inwardLimit: number
  outwardSign: number
}

export function advanceSwing(swing: Swing, delta: number, drive: SwingDrive) {
  const { pivot, length, facing, phase, inwardLimit, outwardSign } = drive
  if (!swing.isAwake) {
    swing.isAwake = true
    swing.pivotX = pivot.x
    swing.pivotZ = pivot.z
    swing.twist = facing
    return
  }
  const elapsed = Math.min(Math.max(delta, 0.001), 0.05)
  const smoothing = 1 - Math.exp(-SPEED_SMOOTHING * elapsed)
  const speedX = MathUtils.lerp(swing.pivotSpeedX, (pivot.x - swing.pivotX) / elapsed, smoothing)
  const speedZ = MathUtils.lerp(swing.pivotSpeedZ, (pivot.z - swing.pivotZ) / elapsed, smoothing)
  const pushX = Math.min(Math.max((speedX - swing.pivotSpeedX) / elapsed, -40), 40)
  const pushZ = Math.min(Math.max((speedZ - swing.pivotSpeedZ) / elapsed, -40), 40)
  swing.pivotX = pivot.x
  swing.pivotZ = pivot.z
  swing.pivotSpeedX = speedX
  swing.pivotSpeedZ = speedZ

  const time = breezeUniforms.breezeTime.value
  const strength = breezeUniforms.breezeStrength.value
  const gustX = strength * (Math.sin(time * 1.7 + phase) + 0.6 * Math.sin(time * 3.1 + phase * 2.3)) * 2.2
  const gustZ = strength * (Math.sin(time * 1.3 + phase * 1.7) + 0.5 * Math.sin(time * 2.7 + phase)) * 1.8
  const gustTwist = strength * Math.sin(time * 0.9 + phase * 1.3) * 5

  const steps = Math.ceil(elapsed / LONGEST_STEP)
  const step = elapsed / steps
  const stiffness = GRAVITY / length
  for (let count = 0; count < steps; count++) {
    swing.speedX += (-stiffness * swing.tiltX - DAMPING * swing.speedX - (pushX - gustX) / length) * step
    swing.speedZ += (-stiffness * swing.tiltZ - DAMPING * swing.speedZ - (pushZ - gustZ) / length) * step
    swing.tiltX += swing.speedX * step
    swing.tiltZ += swing.speedZ * step
    swing.twistSpeed += ((facing - swing.twist) * TWIST_PULL - TWIST_DAMPING * swing.twistSpeed + gustTwist) * step
    swing.twist += swing.twistSpeed * step
  }

  const inwardTilt = -swing.tiltX * outwardSign
  if (inwardTilt > inwardLimit) {
    swing.tiltX = -inwardLimit * outwardSign
    swing.speedX *= -0.25
  }
  const reach = Math.hypot(swing.tiltX, swing.tiltZ)
  if (reach > LARGEST_TILT) {
    swing.tiltX *= LARGEST_TILT / reach
    swing.tiltZ *= LARGEST_TILT / reach
    swing.speedX *= 0.5
    swing.speedZ *= 0.5
  }
}

const upward = new Vector3()
const forward = new Vector3()
const sideways = new Vector3()

export function writeSwingMatrix(swing: Swing, pivot: Vector3, target: Matrix4) {
  upward.set(-swing.tiltX, 1, -swing.tiltZ).normalize()
  forward.set(Math.sin(swing.twist), 0, Math.cos(swing.twist))
  sideways.crossVectors(upward, forward).normalize()
  forward.crossVectors(sideways, upward)
  target.makeBasis(sideways, upward, forward)
  target.setPosition(pivot)
}
