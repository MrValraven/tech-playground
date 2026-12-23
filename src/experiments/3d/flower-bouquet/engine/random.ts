export interface Random {
  next: () => number
  between: (low: number, high: number) => number
  around: (centre: number, spread: number) => number
  pick: <Choice>(choices: readonly Choice[]) => Choice
}

export function createRandom(seed: number): Random {
  let state = Math.floor(seed * 7919 + 104729) >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    between: (low, high) => low + (high - low) * next(),
    around: (centre, spread) => centre + (next() * 2 - 1) * spread,
    pick: (choices) => choices[Math.floor(next() * choices.length)],
  }
}
