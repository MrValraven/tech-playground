import type { BodySurface } from '../../../../components/portrait/jewellery/bodySurface'
import type { DrapedLoop } from '../../../../components/portrait/jewellery/drape'
import { smoothPath } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { add, lengthOf, mixPoints, scaled, subtract } from '../../../../components/portrait/sculpt/vectors'

interface RestingLoopOptions {
  surface: BodySurface
  grippedRoute: readonly Point[]
  lowestHeight: number
  reach: number
}

const HANGING_COUNT = 64
const GRIPPED_STEPS = 9
const ROUNDS = 6
const STEPS_PER_ROUND = 260
const CONTACT_REFRESH = 8
const GRAVITY = 0.0007
const GLIDE = 0.94
const LENGTH_PASSES = 14
const SMOOTHING_PASSES = 6

function evened(points: readonly Point[], reach: number, { settleOnBody }: BodySurface) {
  return points.map((point, index): Point => {
    if (index === 0 || index === points.length - 1) return point
    return settleOnBody(mixPoints(point, mixPoints(points[index - 1], points[index + 1], 0.5), 0.6), reach)
  })
}

function layGrippedPart({ surface, grippedRoute, reach }: RestingLoopOptions) {
  const { path } = smoothPath(grippedRoute, grippedRoute.map(() => 1), GRIPPED_STEPS)
  let laid = path.map(point => surface.settleOnBody(point, reach))
  laid[0] = [0, laid[0][1], laid[0][2]]
  for (let pass = 0; pass < SMOOTHING_PASSES; pass++) laid = evened(laid, reach, surface)
  return laid
}

function hangFromGrip(grip: Point, { surface, lowestHeight, reach }: RestingLoopOptions) {
  const middle: Point = [0, lowestHeight, 0.3]
  let hanging = Array.from({ length: HANGING_COUNT + 1 }, (_, step): Point => {
    const share = step / HANGING_COUNT
    const straight = mixPoints(grip, middle, share)
    return add(straight, [0, 0, 0.16 * Math.sin(share * Math.PI)])
  })
  let speeds = hanging.map((): Point => [0, 0, 0])
  let spacing = lengthOf(subtract(middle, grip)) / HANGING_COUNT
  const contact = new Float64Array(4)
  const planes = new Float64Array((HANGING_COUNT + 1) * 4)

  const refreshContacts = () => {
    hanging.forEach(([x, y, z], index) => {
      surface.sampleInto(x, y, z, contact)
      const [gap, normalX, normalY, normalZ] = contact
      planes.set([normalX, normalY, normalZ, gap - reach - normalX * x - normalY * y - normalZ * z], index * 4)
    })
  }

  const keepLengths = () => {
    for (let pass = 0; pass < LENGTH_PASSES; pass++) {
      for (let step = 0; step < HANGING_COUNT; step++) {
        const index = pass % 2 === 0 ? step : HANGING_COUNT - 1 - step
        const along = subtract(hanging[index + 1], hanging[index])
        const length = lengthOf(along) || 1e-9
        const correction = scaled(along, (length - spacing) / length)
        const isGripped = index === 0
        if (!isGripped) hanging[index] = add(hanging[index], scaled(correction, 0.5))
        hanging[index + 1] = subtract(hanging[index + 1], scaled(correction, isGripped ? 1 : 0.5))
      }
      const [, lowY, lowZ] = hanging[HANGING_COUNT]
      hanging[HANGING_COUNT] = [0, lowY, lowZ]
    }
  }

  const pushOffSkin = () => {
    for (let index = 1; index <= HANGING_COUNT; index++) {
      const [x, y, z] = hanging[index]
      const plane = index * 4
      const gap = planes[plane] * x + planes[plane + 1] * y + planes[plane + 2] * z + planes[plane + 3]
      if (gap >= 0) continue
      hanging[index] = [index === HANGING_COUNT ? 0 : x - planes[plane] * gap, y - planes[plane + 1] * gap, z - planes[plane + 2] * gap]
    }
  }

  for (let round = 0; round < ROUNDS; round++) {
    for (let step = 0; step < STEPS_PER_ROUND; step++) {
      if (step % CONTACT_REFRESH === 0) refreshContacts()
      const before = hanging
      hanging = hanging.map((point, index) => (index === 0 ? point : add(add(point, scaled(speeds[index], GLIDE)), [0, -GRAVITY, 0])))
      keepLengths()
      pushOffSkin()
      speeds = hanging.map((point, index) => subtract(point, before[index]))
    }
    if (round < ROUNDS - 1) spacing += ((hanging[HANGING_COUNT][1] - lowestHeight) * 0.9) / HANGING_COUNT
  }
  return hanging
}

export function layRestingLoop(options: RestingLoopOptions): DrapedLoop {
  const { surface, reach } = options
  const gripped = layGrippedPart(options)
  const hanging = hangFromGrip(gripped[gripped.length - 1], options)
  let half = [...gripped, ...hanging.slice(1)]
  for (let pass = 0; pass < SMOOTHING_PASSES; pass++) {
    half = half.map((point, index): Point => {
      if (index === 0 || index === half.length - 1) return point
      const blended = mixPoints(point, mixPoints(half[index - 1], half[index + 1], 0.5), 0.6)
      return surface.restingField(...blended) < reach + 0.004 ? surface.settleOnBody(blended, reach) : blended
    })
  }
  const mirrored = half.slice(1, -1).reverse().map(([x, y, z]): Point => [-x, y, z])
  const points = [...half, ...mirrored, half[0]]
  let length = 0
  for (let index = 1; index < points.length; index++) length += lengthOf(subtract(points[index], points[index - 1]))
  return { points, length, reaches: Float64Array.from({ length: half.length }, () => reach) }
}
