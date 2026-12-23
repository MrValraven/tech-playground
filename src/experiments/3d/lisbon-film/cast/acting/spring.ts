const SETTLED = 4.7

export class Spring {
  value = 0
  private speed = 0
  private wanted = 0
  private rate = SETTLED

  reset() {
    this.value = this.speed = this.wanted = 0
  }

  aim(wanted: number, seconds: number) {
    this.wanted = wanted
    this.rate = SETTLED / Math.max(0.02, seconds)
  }

  advance(frameTime: number) {
    const { rate } = this
    const offset = this.value - this.wanted
    const push = (this.speed + rate * offset) * frameTime
    const decay = Math.exp(-rate * frameTime)
    this.speed = (this.speed - rate * push) * decay
    this.value = this.wanted + (offset + push) * decay
  }
}
