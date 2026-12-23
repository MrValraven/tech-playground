import { Vector3 } from 'three'
import { clamp } from './turning'

export type Contact = 'grasp' | 'palm' | 'fingertips'

const RETARGETED = 0.03

export class Reaching {
  contact: Contact = 'grasp'
  share = 0
  readonly spot = new Vector3()
  private readonly target = new Vector3()
  private readonly start = new Vector3()
  private isWanted = false
  private travel = 1
  private seconds = 0.4

  reset() {
    this.contact = 'grasp'
    this.share = 0
    this.travel = 1
    this.isWanted = false
  }

  aim(point: Vector3 | null, seconds: number, contact: Contact) {
    this.seconds = Math.max(0.001, seconds)
    if (!point) {
      this.isWanted = false
      return
    }
    const isContinuing = this.isWanted && this.contact === contact
    if (this.share < 0.001) {
      this.spot.copy(point)
      this.start.copy(point)
      this.travel = 1
    } else if (!isContinuing || this.target.distanceTo(point) > RETARGETED) {
      this.start.copy(this.spot)
      this.travel = 0
    }
    this.contact = contact
    this.isWanted = true
    this.target.copy(point)
  }

  carry(offset: Vector3) {
    this.target.add(offset)
    this.start.add(offset)
    this.spot.add(offset)
  }

  advance(frameTime: number) {
    const step = frameTime / this.seconds
    this.share = clamp(this.share + (this.isWanted ? step : -step), 0, 1)
    this.travel = clamp(this.travel + step, 0, 1)
    const { travel } = this
    const eased = travel * travel * travel * (travel * (travel * 6 - 15) + 10)
    this.spot.lerpVectors(this.start, this.target, eased)
  }

  get onTheWay() {
    const { share, travel } = this
    return 4 * Math.max(share * (1 - share), travel * (1 - travel))
  }

  get easedShare() {
    const { share } = this
    return share * share * share * (share * (share * 6 - 15) + 10)
  }
}
