import type { Figure } from '../../../alfama-tram/people/figure'
import { POSE } from '../../../alfama-tram/people/figure'
import { randomBetween } from '../../../alfama-tram/random'
import { followShare, smooth } from '../body/turning'
import { hurryOf } from './carriage'
import { Chance } from './chance'

const TOUCHED = [POSE.sideShift, POSE.hipRoll, POSE.sway, POSE.lean, POSE.twist, POSE.headYaw, POSE.leftElbow, POSE.rightElbow, POSE.leftSpread, POSE.rightSpread] as const

export class StandingStill {
  share = 1
  private readonly chance: Chance
  private readonly kept = new Float32Array(TOUCHED.length)
  private from = 0
  private to = 1
  private travel = 1
  private untilShift = 3
  private elapsed = 0
  private stillness = 1

  constructor(seed: number) {
    this.chance = new Chance(seed)
    this.reset()
  }

  reset() {
    this.chance.reset()
    this.from = this.to = this.chance.next() < 0.5 ? -1 : 1
    this.travel = 1
    this.untilShift = randomBetween(this.chance.next, 2.5, 5)
    this.elapsed = 0
    this.stillness = 1
    this.share = 1
  }

  apply(figure: Figure, frameTime: number) {
    this.elapsed += frameTime
    this.untilShift -= frameTime
    if (this.untilShift < 0) {
      this.untilShift = randomBetween(this.chance.next, 3.5, 7)
      this.from = this.to
      this.to = -Math.sign(this.to) * randomBetween(this.chance.next, 0.6, 1)
      this.travel = 0
    }
    this.travel = Math.min(1, this.travel + frameTime / 1.3)
    const isStill = figure.footing === 'standing' && figure.speed < 0.08
    this.stillness += ((isStill ? 1 : 0) - this.stillness) * followShare(3, frameTime)
    const { aim, physique } = figure
    TOUCHED.forEach((slot, index) => {
      this.kept[index] = aim[slot]
    })
    if (figure.footing === 'choreographed') return
    const hurry = hurryOf(figure)
    aim[POSE.leftElbow] += hurry * 0.3
    aim[POSE.rightElbow] += hurry * 0.3
    aim[POSE.leftSpread] += hurry * 0.05
    aim[POSE.rightSpread] += hurry * 0.05
    const settled = (this.from + (this.to - this.from) * smooth(this.travel)) * this.stillness * this.share
    aim[POSE.sideShift] += settled * 0.02 * physique.scale
    aim[POSE.hipRoll] -= settled * 0.05
    aim[POSE.sway] += settled * 0.042
    aim[POSE.lean] += Math.sin(this.elapsed * 0.73) * 0.007 * this.share
    aim[POSE.twist] += Math.sin(this.elapsed * 0.41 + 1) * 0.01 * this.share
  }

  restore(figure: Figure) {
    TOUCHED.forEach((slot, index) => {
      figure.aim[slot] = this.kept[index]
    })
  }
}
