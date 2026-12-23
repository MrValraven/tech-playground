import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import type { Performer, Side } from '../../cast/performer'
import type { ParcelHolder } from '../../shawl/parcel/parcel'
import type { Shawl } from '../../shawl/shawl'

const HALF_WIDTH = 0.17
const WOOL_ABOVE_PALMS = 0.006

const whole = new Vector3(1, 1, 1)
const upward = new Vector3()
const hold = new Vector3()

export interface ParcelPose {
  place: Vector3
  attitude: Euler
}

export function createCarriedParcel() {
  const frame = new Matrix4()
  const turn = new Quaternion()
  let hanging = 0

  const showPalm = (side: Side, target: Matrix4) => {
    upward.setFromMatrixColumn(frame, 1)
    hold.set(side === 'left' ? HALF_WIDTH : -HALF_WIDTH, -WOOL_ABOVE_PALMS, 0).applyMatrix4(frame)
    target.identity().setPosition(hold)
    target.elements[8] = upward.x * 4
    target.elements[9] = upward.y * 4 - 2
    target.elements[10] = upward.z * 4
    return target
  }

  return {
    placeAt({ place, attitude }: ParcelPose, hangingShare = 0) {
      frame.compose(place, turn.setFromEuler(attitude), whole)
      hanging = hangingShare
    },
    handOver(shawl: Shawl, carrier: Performer) {
      const holder: ParcelHolder = { ...carrier, palmFrame: showPalm, hangingShare: () => hanging }
      shawl.holdByHands(holder)
    },
    spot: (across: number, height: number, deep: number, target: Vector3) => target.set(across, height, deep).applyMatrix4(frame),
    direction: (x: number, y: number, z: number, target: Vector3) => target.set(x, y, z).transformDirection(frame),
  }
}
