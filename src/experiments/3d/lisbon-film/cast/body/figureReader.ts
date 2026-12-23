import { Matrix4 } from 'three'
import type { Quaternion, Vector3 } from 'three'
import type { JointFrames } from '../../../alfama-tram/people/jointFrames'

const VALUES_PER_JOINT = 12
const matrix = new Matrix4()

export function readJoint(frames: JointFrames, joint: number, pivot: Vector3, turn: Quaternion, spot: Vector3) {
  const values = frames.texture.image.data as Float32Array
  const start = joint * VALUES_PER_JOINT
  matrix.set(
    values[start],
    values[start + 1],
    values[start + 2],
    values[start + 3],
    values[start + 4],
    values[start + 5],
    values[start + 6],
    values[start + 7],
    values[start + 8],
    values[start + 9],
    values[start + 10],
    values[start + 11],
    0,
    0,
    0,
    1
  )
  turn.setFromRotationMatrix(matrix).normalize()
  spot.copy(pivot).applyMatrix4(matrix)
}
