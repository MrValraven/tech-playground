export type Point = readonly [x: number, y: number, z: number]
export type DistanceField = (x: number, y: number, z: number) => number
export type CurvePoint = readonly [at: number, value: number]

export function clamp(value: number, low: number, high: number) {
  return value < low ? low : value > high ? high : value
}

export function mix(start: number, end: number, share: number) {
  return start + (end - start) * share
}

export function smoothstep(low: number, high: number, value: number) {
  const share = clamp((value - low) / (high - low), 0, 1)
  return share * share * (3 - 2 * share)
}

export function bump(value: number, centre: number, width: number) {
  const reach = (value - centre) / width
  return Math.exp(-reach * reach)
}

export function smoothUnion(first: number, second: number, blend: number) {
  const overlap = blend - Math.abs(first - second)
  const nearest = first < second ? first : second
  return overlap <= 0 ? nearest : nearest - (overlap * overlap) / (4 * blend)
}

export function softUnion(first: number, second: number, blend: number) {
  const reach = blend * 1.5
  const overlap = Math.max(reach - Math.abs(first - second), 0) / reach
  return Math.min(first, second) - (overlap * overlap * overlap * reach) / 6
}

export function softCarve(body: number, cutter: number, blend: number) {
  return -softUnion(-body, cutter, blend)
}

export function smoothCarve(body: number, cutter: number, blend: number) {
  return -smoothUnion(-body, cutter, blend)
}

export function ellipsoid(x: number, y: number, z: number, radiusX: number, radiusY: number, radiusZ: number) {
  const scaledX = x / radiusX
  const scaledY = y / radiusY
  const scaledZ = z / radiusZ
  const reach = Math.sqrt(scaledX * scaledX + scaledY * scaledY + scaledZ * scaledZ)
  const slopeX = scaledX / radiusX
  const slopeY = scaledY / radiusY
  const slopeZ = scaledZ / radiusZ
  const slope = Math.sqrt(slopeX * slopeX + slopeY * slopeY + slopeZ * slopeZ)
  return slope < 1e-6 ? -Math.min(radiusX, radiusY, radiusZ) : (reach * (reach - 1)) / slope
}

export function capsule(x: number, y: number, z: number, start: Point, end: Point, startRadius: number, endRadius: number) {
  const axisX = end[0] - start[0]
  const axisY = end[1] - start[1]
  const axisZ = end[2] - start[2]
  const fromX = x - start[0]
  const fromY = y - start[1]
  const fromZ = z - start[2]
  const share = clamp(
    (fromX * axisX + fromY * axisY + fromZ * axisZ) / (axisX * axisX + axisY * axisY + axisZ * axisZ),
    0,
    1,
  )
  const offX = fromX - axisX * share
  const offY = fromY - axisY * share
  const offZ = fromZ - axisZ * share
  return Math.sqrt(offX * offX + offY * offY + offZ * offZ) - startRadius - (endRadius - startRadius) * share
}

export function polyline(x: number, y: number, z: number, points: readonly Point[], radii: readonly number[], blend = 0) {
  let nearest = Infinity
  for (let index = 0; index < points.length - 1; index++) {
    const distance = capsule(x, y, z, points[index], points[index + 1], radii[index], radii[index + 1])
    nearest = blend > 0 && nearest !== Infinity ? smoothUnion(nearest, distance, blend) : Math.min(nearest, distance)
  }
  return nearest
}

const CURVE_STEPS = 1024

export function createCurve(points: readonly CurvePoint[]) {
  const first = points[0][0]
  const last = points[points.length - 1][0]
  const slopes = points.map((_, index) => {
    if (index === 0) return (points[1][1] - points[0][1]) / (points[1][0] - points[0][0])
    if (index === points.length - 1) {
      return (points[index][1] - points[index - 1][1]) / (points[index][0] - points[index - 1][0])
    }
    const before = (points[index][1] - points[index - 1][1]) / (points[index][0] - points[index - 1][0])
    const after = (points[index + 1][1] - points[index][1]) / (points[index + 1][0] - points[index][0])
    const beforeSpan = points[index][0] - points[index - 1][0]
    const afterSpan = points[index + 1][0] - points[index][0]
    return (before * afterSpan + after * beforeSpan) / (beforeSpan + afterSpan)
  })
  const table = new Float64Array(CURVE_STEPS + 2)
  let span = 0
  for (let step = 0; step <= CURVE_STEPS; step++) {
    const at = first + ((last - first) * step) / CURVE_STEPS
    while (span < points.length - 2 && at > points[span + 1][0]) span++
    const width = points[span + 1][0] - points[span][0]
    const share = (at - points[span][0]) / width
    const square = share * share
    const cube = square * share
    table[step] =
      (2 * cube - 3 * square + 1) * points[span][1] +
      (cube - 2 * square + share) * width * slopes[span] +
      (3 * square - 2 * cube) * points[span + 1][1] +
      (cube - square) * width * slopes[span + 1]
  }
  table[CURVE_STEPS + 1] = table[CURVE_STEPS]
  const scale = CURVE_STEPS / (last - first)
  return (at: number) => {
    const position = clamp((at - first) * scale, 0, CURVE_STEPS)
    const step = Math.floor(position)
    return table[step] + (table[step + 1] - table[step]) * (position - step)
  }
}

export function smoothPath(points: readonly Point[], radii: readonly number[], stepsPerSpan: number) {
  const distances = [0]
  for (let index = 1; index < points.length; index++) {
    const [x, y, z] = points[index]
    const [beforeX, beforeY, beforeZ] = points[index - 1]
    distances.push(distances[index - 1] + Math.hypot(x - beforeX, y - beforeY, z - beforeZ))
  }
  const tangents = points.map((_, index) => {
    const before = Math.max(index - 1, 0)
    const after = Math.min(index + 1, points.length - 1)
    const span = distances[after] - distances[before]
    return [0, 1, 2].map(axis => (points[after][axis] - points[before][axis]) / span)
  })
  const path: Point[] = []
  const thickness: number[] = []
  for (let span = 0; span < points.length - 1; span++) {
    const length = distances[span + 1] - distances[span]
    for (let step = 0; step < stepsPerSpan; step++) {
      const share = step / stepsPerSpan
      const square = share * share
      const cube = square * share
      const blend = (axis: 0 | 1 | 2) =>
        (2 * cube - 3 * square + 1) * points[span][axis] +
        (cube - 2 * square + share) * length * tangents[span][axis] +
        (3 * square - 2 * cube) * points[span + 1][axis] +
        (cube - square) * length * tangents[span + 1][axis]
      path.push([blend(0), blend(1), blend(2)])
      thickness.push(mix(radii[span], radii[span + 1], share * share * (3 - 2 * share)))
    }
  }
  path.push(points[points.length - 1])
  thickness.push(radii[radii.length - 1])
  return { path, thickness }
}
