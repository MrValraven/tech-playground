import { Matrix4, Quaternion, Vector3 } from 'three'
import { PROPORTIONS } from './proportions'

const UP = new Vector3(0, 1, 0)

export interface HeadPosition {
  polar: number
  around: number
  lift: number
  scale: number
  spin: number
  uprightness: number
}

export function headDirection({ polar, around }: Pick<HeadPosition, 'polar' | 'around'>) {
  const tilt = (polar * Math.PI) / 180
  const heading = (around * Math.PI) / 180
  return new Vector3(Math.sin(tilt) * Math.sin(heading), Math.cos(tilt), Math.sin(tilt) * Math.cos(heading))
}

export function headPoint(head: HeadPosition) {
  return headDirection(head)
    .multiplyScalar(PROPORTIONS.domeRadius + head.lift)
    .add(new Vector3(0, PROPORTIONS.domeCentreHeight, 0))
}

export function headFacing(head: HeadPosition) {
  return headDirection(head).lerp(UP, head.uprightness).normalize()
}

export function headMatrix(head: HeadPosition) {
  const facing = headFacing(head)
  const turn = new Quaternion()
    .setFromUnitVectors(UP, facing)
    .multiply(new Quaternion().setFromAxisAngle(UP, (head.spin * Math.PI) / 180))
  return new Matrix4().compose(headPoint(head), turn, new Vector3().setScalar(head.scale))
}
