import type { Point } from '../sculpt/fieldMath'
import { lengthOf, mixPoints, subtract } from '../sculpt/vectors'
import type { BodySurface } from './bodySurface'

export interface DrapedLoop {
  points: Point[]
  length: number
  reaches: Float64Array
}

interface DrapeOptions {
  surface: BodySurface
  lowestHeight: number
  startWidth: number
  startCorners?: readonly Point[]
  reachAt: (share: number) => number
  beneath?: readonly DrapedLoop[]
}

const HALF_COUNT = 90
const ROUNDS = 5
const STEPS_PER_ROUND = 220
const CONTACT_REFRESH = 10
const GRAVITY = 0.0011
const GLIDE = 0.93
const LENGTH_PASSES = 4

function cornersAround(lowestHeight: number, startWidth: number): Point[] {
  const nape: Point = [0, -1.62, -0.98]
  const shoulder: Point = [startWidth, -1.62, -0.2]
  const chest: Point = [startWidth * 0.8, -2.2, 0.62]
  const lowest: Point = [0, lowestHeight + 0.05, 0.95]
  return [nape, [startWidth * 0.75, -1.58, -0.78], shoulder, chest, lowest]
}

function startingHalf(corners: readonly Point[]) {
  const spans = corners.length - 1
  return Array.from({ length: HALF_COUNT + 1 }, (_, step) => {
    const place = (step / HALF_COUNT) * spans
    const span = Math.min(Math.floor(place), spans - 1)
    return mixPoints(corners[span], corners[span + 1], place - span)
  })
}

function pathLength(points: readonly Point[]) {
  let total = 0
  for (let index = 1; index < points.length; index++) total += lengthOf(subtract(points[index], points[index - 1]))
  return total
}

const nearestAway = new Float64Array(4)

function findNearestBeneath(x: number, y: number, z: number, loop: DrapedLoop) {
  let nearest = Infinity
  for (let index = 0; index < HALF_COUNT; index++) {
    const start = loop.points[index]
    const end = loop.points[index + 1]
    const alongX = end[0] - start[0]
    const alongY = end[1] - start[1]
    const alongZ = end[2] - start[2]
    const fromX = x - start[0]
    const fromY = y - start[1]
    const fromZ = z - start[2]
    const travelled = (fromX * alongX + fromY * alongY + fromZ * alongZ) / (alongX * alongX + alongY * alongY + alongZ * alongZ + 1e-12)
    const share = travelled < 0 ? 0 : travelled > 1 ? 1 : travelled
    const awayX = fromX - alongX * share
    const awayY = fromY - alongY * share
    const awayZ = fromZ - alongZ * share
    const distance = awayX * awayX + awayY * awayY + awayZ * awayZ
    if (distance >= nearest) continue
    nearest = distance
    nearestAway[1] = awayX
    nearestAway[2] = awayY
    nearestAway[3] = awayZ
  }
  const length = Math.sqrt(nearest) + 1e-9
  nearestAway[0] = length
  nearestAway[1] /= length
  nearestAway[2] /= length
  nearestAway[3] /= length
}

export function drapeLoop({
  surface,
  lowestHeight,
  startWidth,
  startCorners = cornersAround(lowestHeight, startWidth),
  reachAt,
  beneath = [],
}: DrapeOptions): DrapedLoop {
  const count = HALF_COUNT + 1
  const planesPerPoint = 1 + beneath.length
  const places = new Float64Array(count * 3)
  const speeds = new Float64Array(count * 3)
  const planes = new Float64Array(count * planesPerPoint * 4)
  const reaches = Float64Array.from({ length: count }, (_, index) => reachAt(index / HALF_COUNT))
  const initial = startingHalf(startCorners)
  initial.forEach((point, index) => places.set(point, index * 3))
  let spacing = pathLength(initial) / HALF_COUNT

  const contact = new Float64Array(4)
  const rememberPlane = (plane: number, place: number, reach: number, found: Float64Array) => {
    planes[plane] = found[1]
    planes[plane + 1] = found[2]
    planes[plane + 2] = found[3]
    planes[plane + 3] =
      found[0] - reach - found[1] * places[place] - found[2] * places[place + 1] - found[3] * places[place + 2]
  }

  const refreshContacts = () => {
    for (let index = 0; index < count; index++) {
      const place = index * 3
      const reach = reaches[index]
      const plane = index * planesPerPoint * 4
      surface.sampleInto(places[place], places[place + 1], places[place + 2], contact)
      rememberPlane(plane, place, reach, contact)
      for (let layer = 0; layer < beneath.length; layer++) {
        findNearestBeneath(places[place], places[place + 1], places[place + 2], beneath[layer])
        rememberPlane(plane + (layer + 1) * 4, place, reach + beneath[layer].reaches[index], nearestAway)
      }
    }
  }

  const resolveContacts = () => {
    for (let index = 0; index < count; index++) {
      for (let layer = planesPerPoint - 1; layer >= 0; layer--) {
        const plane = (index * planesPerPoint + layer) * 4
        const place = index * 3
        const gap =
          planes[plane] * places[place] +
          planes[plane + 1] * places[place + 1] +
          planes[plane + 2] * places[place + 2] +
          planes[plane + 3]
        if (gap >= 0) continue
        places[place] -= planes[plane] * gap
        places[place + 1] -= planes[plane + 1] * gap
        places[place + 2] -= planes[plane + 2] * gap
      }
    }
  }

  const keepLengths = () => {
    for (let pass = 0; pass < LENGTH_PASSES; pass++) {
      for (let step = 0; step < HALF_COUNT; step++) {
        const index = pass % 2 === 0 ? step : HALF_COUNT - 1 - step
        const start = index * 3
        const end = start + 3
        const alongX = places[end] - places[start]
        const alongY = places[end + 1] - places[start + 1]
        const alongZ = places[end + 2] - places[start + 2]
        const length = Math.sqrt(alongX * alongX + alongY * alongY + alongZ * alongZ) + 1e-9
        const correction = ((length - spacing) / length) * 0.5
        const startShare = index === 0 ? 0 : 1
        const endShare = index === HALF_COUNT - 1 ? 0 : 1
        places[start] += alongX * correction * startShare
        places[start + 1] += alongY * correction
        places[start + 2] += alongZ * correction
        places[end] -= alongX * correction * endShare
        places[end + 1] -= alongY * correction
        places[end + 2] -= alongZ * correction
      }
    }
  }

  const previous = new Float64Array(places.length)
  for (let round = 0; round < ROUNDS; round++) {
    const glide = GLIDE * (round === ROUNDS - 1 ? 0.92 : 1)
    for (let step = 0; step < STEPS_PER_ROUND; step++) {
      if (step % CONTACT_REFRESH === 0) refreshContacts()
      previous.set(places)
      for (let index = 0; index < places.length; index++) {
        places[index] += speeds[index] * glide - (index % 3 === 1 ? GRAVITY : 0)
      }
      keepLengths()
      resolveContacts()
      places[0] = 0
      places[HALF_COUNT * 3] = 0
      for (let index = 0; index < places.length; index++) speeds[index] = places[index] - previous[index]
    }
    if (round < ROUNDS - 1) {
      const missing = places[HALF_COUNT * 3 + 1] - lowestHeight
      spacing += (missing * 1.05) / HALF_COUNT
    }
  }

  const half = Array.from({ length: count }, (_, index): Point => [places[index * 3], places[index * 3 + 1], places[index * 3 + 2]])
  const settled = smoothHalf(half).map((point, index) => settleIfTouching(point, reaches[index], surface))
  const mirrored = settled.slice(1, -1).reverse().map(([x, y, z]): Point => [-x, y, z])
  const points = [...settled, ...mirrored, settled[0]]
  return { points, length: pathLength(points), reaches }
}

function settleIfTouching(point: Point, reach: number, { restingField, settleOnBody }: BodySurface): Point {
  const gap = restingField(...point) - reach
  return gap < 0.006 ? settleOnBody(point, reach) : point
}

function smoothHalf(points: readonly Point[]) {
  return points.map((point, index): Point => {
    const before = points[Math.max(index - 1, 0)]
    const after = points[Math.min(index + 1, points.length - 1)]
    const blended = mixPoints(point, mixPoints(before, after, 0.5), 0.5)
    return index === 0 || index === points.length - 1 ? [0, blended[1], blended[2]] : blended
  })
}

interface LoopWalker {
  length: number
  pointAt: (distance: number) => Point
}

export function createLoopWalker(points: readonly Point[]): LoopWalker {
  const distances = [0]
  for (let index = 1; index < points.length; index++) {
    distances.push(distances[index - 1] + lengthOf(subtract(points[index], points[index - 1])))
  }
  const length = distances[distances.length - 1]
  const count = points.length - 1
  return {
    length,
    pointAt: distance => {
      const travelled = ((distance % length) + length) % length
      let low = 0
      let high = count
      while (high - low > 1) {
        const middle = (low + high) >> 1
        if (distances[middle] <= travelled) low = middle
        else high = middle
      }
      const share = (travelled - distances[low]) / (distances[high] - distances[low] || 1)
      const before = points[(low + count - 1) % count]
      const start = points[low]
      const end = points[high % count]
      const after = points[(high + 1) % count]
      const square = share * share
      const cube = square * share
      const blend = (axis: 0 | 1 | 2) =>
        0.5 *
        (2 * start[axis] +
          (end[axis] - before[axis]) * share +
          (2 * before[axis] - 5 * start[axis] + 4 * end[axis] - after[axis]) * square +
          (3 * start[axis] - before[axis] - 3 * end[axis] + after[axis]) * cube)
      return [blend(0), blend(1), blend(2)]
    },
  }
}
