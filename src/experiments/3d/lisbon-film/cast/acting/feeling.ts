import type { Expression } from '../face/face'
import { clamp, smooth } from '../body/turning'

type Feature = keyof Expression

const calm: Expression = { smile: 0, sorrow: 0, wonder: 0, browLift: 0, mouthOpen: 0 }
const features = Object.keys(calm) as Feature[]

export class Feeling {
  readonly shown: Expression = { ...calm }
  private readonly from: Expression = { ...calm }
  private readonly to: Expression = { ...calm }
  private readonly now: Expression = { ...calm }
  private travel = 1
  private seconds = 1

  reset() {
    for (const store of [this.shown, this.from, this.to, this.now]) Object.assign(store, calm)
    this.travel = 1
  }

  express(wanted: Partial<Expression>, seconds: number) {
    const isRepeated = features.every(feature => wanted[feature] === undefined || wanted[feature] === this.to[feature])
    if (isRepeated) return
    Object.assign(this.from, this.now)
    Object.assign(this.to, wanted)
    this.travel = 0
    this.seconds = Math.max(0.01, seconds)
  }

  advance(frameTime: number, gasp: number) {
    this.travel = clamp(this.travel + frameTime / this.seconds, 0, 1)
    const share = smooth(this.travel)
    for (const feature of features) {
      this.now[feature] = this.from[feature] + (this.to[feature] - this.from[feature]) * share
      this.shown[feature] = this.now[feature]
    }
    this.shown.mouthOpen = Math.min(1, this.now.mouthOpen + gasp * 0.5)
  }
}
