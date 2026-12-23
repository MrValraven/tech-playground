import { randomBetween } from '../../../alfama-tram/random'
import { clamp, smooth } from '../body/turning'
import { Chance } from './chance'

const CLOSING = 0.06
const HELD = 0.03
const BLINK_SECONDS = 0.18
const DOUBLE_CHANCE = 0.18
const REST_BETWEEN = 0.5

export class Lids {
  closed = 0
  private readonly chance: Chance
  private untilNext = 2
  private blinking = BLINK_SECONDS
  private hasSecond = false
  private from = 0
  private to = 0
  private travel = 1
  private seconds = 1

  constructor(seed: number) {
    this.chance = new Chance(seed)
    this.reset()
  }

  reset() {
    this.chance.reset()
    this.untilNext = randomBetween(this.chance.next, 1.2, 4)
    this.blinking = BLINK_SECONDS
    this.hasSecond = false
    this.from = this.to = 0
    this.travel = 1
    this.closed = 0
  }

  blink() {
    if (this.blinking < BLINK_SECONDS) return
    this.blinking = 0
    this.untilNext = Math.max(this.untilNext, randomBetween(this.chance.next, 1.8, 4.5))
  }

  blinkWithGaze() {
    if (this.blinking > BLINK_SECONDS + REST_BETWEEN) this.blink()
  }

  close(share: number, seconds: number) {
    if (share === this.to) return
    this.from = this.held
    this.to = share
    this.travel = 0
    this.seconds = Math.max(0.01, seconds)
  }

  private get held() {
    return this.from + (this.to - this.from) * smooth(this.travel)
  }

  advance(frameTime: number) {
    this.travel = clamp(this.travel + frameTime / this.seconds, 0, 1)
    this.untilNext -= frameTime
    this.blinking += frameTime
    if (this.untilNext < 0) {
      this.blinking = 0
      this.untilNext = randomBetween(this.chance.next, 2.5, 6)
      this.hasSecond = this.chance.next() < DOUBLE_CHANCE
    } else if (this.hasSecond && this.blinking > BLINK_SECONDS + 0.07) {
      this.blinking = 0
      this.hasSecond = false
    }
    const { blinking } = this
    const shut = blinking < CLOSING ? smooth(blinking, 0, CLOSING) : 1 - smooth(blinking, CLOSING + HELD, BLINK_SECONDS)
    this.closed = Math.max(this.held, shut)
  }
}
