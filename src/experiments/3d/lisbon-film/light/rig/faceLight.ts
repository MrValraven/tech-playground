import { Vector3 } from 'three'
import type { Vector3Tuple } from 'three'
import type { CharacterRig } from '../../screenplay/shot'

const KEY_DISTANCE = 1.9
const FILL_DISTANCE = 2.4
const RIM_DISTANCE = 1.8

export interface FaceLight {
  subject: Vector3
  camera: Vector3
  source: Vector3Tuple | 'sun'
  key?: number
  fill?: number
  rim?: number
}

const source = new Vector3()
const camera = new Vector3()

const standAt = (direction: Vector3, distance: number) => direction.normalize().multiplyScalar(distance).toArray()

export function lightFace(plan: FaceLight): CharacterRig {
  const { subject, key = 1.5, fill = 0.45, rim = 1.6 } = plan
  camera.copy(plan.camera).sub(subject).setY(0).normalize()
  if (plan.source === 'sun') source.copy(camera)
  else source.fromArray(plan.source).sub(subject)
  const side = Math.sign(camera.z * source.x - camera.x * source.z) || 1
  const sideways = new Vector3(camera.z * side, 0, -camera.x * side)
  const fillPlace = camera.clone().addScaledVector(sideways, -0.35).setY(0.1)
  const rimPlace = camera.clone().negate().addScaledVector(sideways, -0.7).setY(0.8)
  return {
    subject,
    key: { from: plan.source === 'sun' ? 'sun' : standAt(source.setY(Math.max(source.y, 0.35 * source.length())), KEY_DISTANCE), strength: key },
    fill: { from: standAt(fillPlace, FILL_DISTANCE), strength: fill },
    rim: { from: standAt(rimPlace, RIM_DISTANCE), strength: rim },
  }
}
