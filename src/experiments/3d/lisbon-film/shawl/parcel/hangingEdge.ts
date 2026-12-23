import type { Matrix4 } from 'three'
import { TICK } from '../cloth/clothSimulation'
import { PARCEL } from './parcelGeometry'

const GRIP_DEPTH = 0.085
const GRIP_WIDTH = 0.11
const CURVE_LENGTH = 0.115
const FULLEST_ANGLE = 1.32
const MIDDLE_SAG = 0.042
const CORNER_DROP = 0.034
const PLEAT = 0.013
const FOLDS_REACH = 0.15
const FOLDS_ROUNDNESS = 6
const FOLDS_CENTRE = 0.005
const SHORTEST_HEM = 0.166
const CORNER_ROUNDING = 1.2
const STIFFNESS = 85
const DAMPING = 5
const PUSH_OF_AIR = 0.55
const WIDEST_SWING = 0.5

export class HangingEdge {
  share = 0
  swing = 0
  private speed = 0
  private lastDepth = 0
  private lastHeight = 0

  still() {
    this.share = 0
    this.swing = 0
    this.speed = 0
  }

  follow(matrix: Matrix4, share: number, ticks: number, isFirstStep: boolean) {
    const { elements } = matrix
    const depth = elements[12] * elements[8] + elements[14] * elements[10]
    const height = elements[13]
    if (isFirstStep) {
      this.lastDepth = depth
      this.lastHeight = height
    }
    const seconds = Math.max(1, ticks) * TICK
    const pull = (PUSH_OF_AIR * (height - this.lastHeight - (depth - this.lastDepth))) / seconds
    this.lastDepth = depth
    this.lastHeight = height
    this.share = share
    for (let tick = 0; tick < ticks; tick++) {
      this.speed += (STIFFNESS * (pull - this.swing) - DAMPING * this.speed) * TICK
      this.swing = Math.max(-WIDEST_SWING, Math.min(WIDEST_SWING, this.swing + this.speed * TICK))
    }
  }

  remember() {
    const { share, swing, speed, lastDepth, lastHeight } = this
    return () => Object.assign(this, { share, swing, speed, lastDepth, lastHeight })
  }

  shape(points: { [index: number]: number; length: number }) {
    const { share, swing } = this
    if (share < 1e-4) return
    for (let start = 0; start < points.length; start += 3) {
      const x = points[start]
      const above = points[start + 1] - PARCEL.height / 2
      const fromGrip = GRIP_DEPTH - points[start + 2]
      const evenHem = SHORTEST_HEM + Math.max(0, PARCEL.width / 2 - Math.abs(x)) * CORNER_ROUNDING
      const reach = Math.min(Math.abs(fromGrip), evenHem + (1 - share) * PARCEL.depth)
      const beside = Math.min(1, Math.abs(x) / GRIP_WIDTH)
      const beyond = Math.max(0, Math.abs(x) - GRIP_WIDTH) / (PARCEL.width / 2 - GRIP_WIDTH)
      const middle = 0.5 + 0.5 * Math.cos(beside * Math.PI)
      const angle = share * (FULLEST_ANGLE - 0.14 * middle + swing)
      const curl = angle / CURVE_LENGTH
      const curved = Math.min(reach, CURVE_LENGTH)
      const straight = reach - curved
      const turned = curved * curl
      const sine = Math.sin(turned)
      const cosine = Math.cos(turned)
      const isStraight = Math.abs(curl) < 1e-3
      const along = (isStraight ? curved : sine / curl) + straight * cosine
      const drop = (isStraight ? 0 : (1 - cosine) / curl) + straight * sine
      const loose = Math.min(1, reach / 0.18)
      const pleat = share * PLEAT * loose * Math.sin(x * 52 + 0.8 + reach * 5)
      const outward = above + pleat
      const depthInFolds = Math.max(0, 0.5 - above / PARCEL.height)
      const underneath = depthInFolds * Math.max(0, FOLDS_REACH - FOLDS_ROUNDNESS * (fromGrip - FOLDS_CENTRE) ** 2 - drop)
      const sag = share * (MIDDLE_SAG * middle + CORNER_DROP * beyond * beyond * cosine ** 3 + underneath)
      points[start + 1] = PARCEL.height / 2 - drop + cosine * outward - sag
      points[start + 2] = GRIP_DEPTH - Math.sign(fromGrip) * (along + sine * outward)
    }
  }
}
