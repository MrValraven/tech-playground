import { Matrix4, Quaternion, Vector3 } from 'three'

const basis = new Matrix4()
const third = new Vector3()
const axis = new Vector3()

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
export const mix = (from: number, to: number, share: number) => from + (to - from) * share
export const smooth = (value: number, low = 0, high = 1) => {
  const share = clamp((value - low) / (high - low), 0, 1)
  return share * share * (3 - 2 * share)
}
export const followShare = (rate: number, frameTime: number) => 1 - Math.exp(-rate * frameTime)

export function turnFromAxes(across: Vector3, upward: Vector3, target: Quaternion) {
  third.crossVectors(across, upward)
  return target.setFromRotationMatrix(basis.makeBasis(across, upward, third))
}

export function turnAbout(x: number, y: number, z: number, angle: number, target: Quaternion) {
  return target.setFromAxisAngle(axis.set(x, y, z), angle)
}

export function removeAlong(vector: Vector3, direction: Vector3) {
  return vector.addScaledVector(direction, -vector.dot(direction))
}

export function anyAcross(direction: Vector3, target: Vector3) {
  target.set(0, 1, 0)
  if (Math.abs(direction.y) > 0.9) target.set(1, 0, 0)
  return removeAlong(target, direction).normalize()
}
