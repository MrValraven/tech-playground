import { createRandom } from '../../../alfama-tram/random'

const STRIDE = 0x6d2b79f5

export class Chance {
  private draws = 0
  private readonly seed: number

  constructor(seed: number) {
    this.seed = seed
  }

  reset() {
    this.draws = 0
  }

  readonly next = () => createRandom(this.seed + STRIDE * this.draws++)()
}
