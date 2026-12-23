export type Point = [number, number, number]

export const clamp = (value: number, low = 0, high = 1) => (value < low ? low : value > high ? high : value)

export const mix = (from: number, to: number, share: number) => from + (to - from) * share

export const smooth = (low: number, high: number, value: number) => {
  const share = clamp((value - low) / (high - low))
  return share * share * (3 - 2 * share)
}

export const bell = (value: number, centre: number, width: number) => {
  const reach = (value - centre) / width
  return reach > 2.6 || reach < -2.6 ? 0 : Math.exp(-reach * reach)
}

export const patch = (x: number, y: number, centreX: number, centreY: number, radiusX: number, radiusY = radiusX) => {
  const reachX = (x - centreX) / radiusX
  const reachY = (y - centreY) / radiusY
  const reach = reachX * reachX + reachY * reachY
  return reach > 6.5 ? 0 : Math.exp(-reach)
}

export const softMax = (first: number, second: number, blend: number) => {
  const share = clamp(0.5 + (0.5 * (first - second)) / blend)
  return mix(second, first, share) + blend * share * (1 - share)
}

export type CurveKnot = readonly [at: number, value: number]

export function createCurve(knots: readonly CurveKnot[]) {
  const slopes = knots.map(([at, value], index) => {
    if (index === 0 || index === knots.length - 1) return 0
    const [previousAt, previousValue] = knots[index - 1]
    const [nextAt, nextValue] = knots[index + 1]
    const before = (value - previousValue) / (at - previousAt)
    const after = (nextValue - value) / (nextAt - at)
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
  })
  return (at: number) => {
    const last = knots.length - 1
    if (at <= knots[0][0]) return knots[0][1]
    if (at >= knots[last][0]) return knots[last][1]
    let upper = 1
    while (knots[upper][0] < at) upper++
    const [fromAt, fromValue] = knots[upper - 1]
    const [toAt, toValue] = knots[upper]
    const span = toAt - fromAt
    const share = (at - fromAt) / span
    const square = share * share
    const cube = square * share
    return (
      fromValue * (2 * cube - 3 * square + 1) +
      toValue * (3 * square - 2 * cube) +
      slopes[upper - 1] * span * (cube - 2 * square + share) +
      slopes[upper] * span * (cube - square)
    )
  }
}

export function distanceToPath(x: number, y: number, path: readonly (readonly [number, number])[], nearest: { distance: number; side: number; along: number }) {
  nearest.distance = Infinity
  for (let index = 1; index < path.length; index++) {
    const [fromX, fromY] = path[index - 1]
    const alongX = path[index][0] - fromX
    const alongY = path[index][1] - fromY
    const offsetX = x - fromX
    const offsetY = y - fromY
    const share = clamp((offsetX * alongX + offsetY * alongY) / (alongX * alongX + alongY * alongY))
    const gapX = offsetX - alongX * share
    const gapY = offsetY - alongY * share
    const distance = Math.sqrt(gapX * gapX + gapY * gapY)
    if (distance < nearest.distance) {
      nearest.distance = distance
      nearest.side = alongX * offsetY - alongY * offsetX > 0 ? 1 : -1
      nearest.along = (index - 1 + share) / (path.length - 1)
    }
  }
  return nearest
}
