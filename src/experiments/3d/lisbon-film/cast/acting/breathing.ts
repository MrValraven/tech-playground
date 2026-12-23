import { clamp, followShare } from '../body/turning'

const CALM_DEPTH = 0.22
const CALM_RATE = 13
const INHALED_AT = 0.42

export class Breathing {
  swell = 0
  rise = 0
  gasp = 0
  private depth = CALM_DEPTH
  private rate = CALM_RATE
  private wantedDepth = CALM_DEPTH
  private wantedRate = CALM_RATE
  private phase = 0

  reset() {
    this.depth = this.wantedDepth = CALM_DEPTH
    this.rate = this.wantedRate = CALM_RATE
    this.phase = 0
  }

  take(depth: number, breathsPerMinute: number) {
    this.wantedDepth = clamp(depth, 0, 1)
    this.wantedRate = breathsPerMinute
  }

  advance(frameTime: number) {
    const share = followShare(1.6, frameTime)
    this.depth += (this.wantedDepth - this.depth) * share
    this.rate += (this.wantedRate - this.rate) * share
    this.phase = (this.phase + (this.rate / 60) * frameTime) % 1
    const { phase, depth } = this
    const filled = phase < INHALED_AT ? 0.5 - 0.5 * Math.cos((phase / INHALED_AT) * Math.PI) : 0.5 + 0.5 * Math.cos(((phase - INHALED_AT) / (1 - INHALED_AT)) * Math.PI)
    this.swell = filled * depth
    this.rise = (filled - 0.42) * depth
    this.gasp = Math.max(0, depth - 0.45) * (0.35 + 0.65 * filled)
  }
}
