export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export const mix = (from: number, to: number, share: number) => from + (to - from) * share

export const shareOf = (value: number, from: number, to: number) => clamp((value - from) / (to - from), 0, 1)

export const eased = (value: number, from = 0, to = 1) => {
  const share = shareOf(value, from, to)
  return share * share * share * (share * (share * 6 - 15) + 10)
}

export const easedOut = (value: number, from = 0, to = 1) => 1 - (1 - shareOf(value, from, to)) ** 3

export const easedIn = (value: number, from = 0, to = 1) => shareOf(value, from, to) ** 3
