export type Knot = readonly [at: number, value: number]
export type Curve = (at: number) => number

export function curveThrough(knots: readonly Knot[], scale = 1, valueScale = 1): Curve {
  const places = knots.map(([at]) => at * scale)
  const values = knots.map(([, value]) => value * valueScale)
  const last = knots.length - 1
  const secants = places.slice(1).map((place, index) => (values[index + 1] - values[index]) / (place - places[index]))
  const slopes = places.map((_, index) => {
    if (index === 0) return secants[0]
    if (index === last) return secants[last - 1]
    const before = secants[index - 1]
    const after = secants[index]
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
  })
  return at => {
    if (at <= places[0]) return values[0]
    if (at >= places[last]) return values[last]
    let span = 0
    while (at > places[span + 1]) span++
    const width = places[span + 1] - places[span]
    const share = (at - places[span]) / width
    const square = share * share
    const cube = square * share
    return (
      values[span] * (2 * cube - 3 * square + 1) +
      slopes[span] * width * (cube - 2 * square + share) +
      values[span + 1] * (3 * square - 2 * cube) +
      slopes[span + 1] * width * (cube - square)
    )
  }
}

export const bump = (value: number, centre: number, width: number) => Math.exp(-(((value - centre) / width) ** 2))
