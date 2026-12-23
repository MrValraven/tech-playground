export type RandomSource = () => number

export function createRandom(seed: number): RandomSource {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

export function randomBetween(random: RandomSource, low: number, high: number) {
  return low + (high - low) * random()
}

export function pickFrom<Item>(random: RandomSource, items: readonly Item[]) {
  return items[Math.floor(random() * items.length)]
}
