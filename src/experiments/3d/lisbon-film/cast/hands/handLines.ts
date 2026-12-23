import { clamp, smooth } from '../body/turning'
import { FINGER, FINGER_COUNT, fingerPlans } from './handPlan'
import { fingerDistance, palmDistance } from './handShape'
import { fingerBone } from '../body/skeleton'
import type { Side } from '../body/skeleton'
import type { Influence } from '../body/tailoring/influences'

type Line = readonly (readonly [y: number, z: number])[]

const palmStrokes: readonly Line[] = [
  [[-0.052, 0.036], [-0.054, 0.026], [-0.05, 0.016], [-0.04, 0.009], [-0.026, 0.006], [-0.014, 0.007]],
  [[-0.053, 0.036], [-0.057, 0.024], [-0.057, 0.008], [-0.052, -0.01], [-0.044, -0.026]],
  [[-0.079, 0.018], [-0.073, 0.008], [-0.067, -0.006], [-0.063, -0.02], [-0.063, -0.036]],
  [[-0.0015, 0.024], [-0.0035, 0.008], [-0.003, -0.01], [-0.0005, -0.025]],
]

const SPANS = 5
const curved = (line: Line): Line =>
  line.slice(0, -1).flatMap((from, index) => {
    const to = line[index + 1]
    const before = line[Math.max(0, index - 1)]
    const after = line[Math.min(line.length - 1, index + 2)]
    return Array.from({ length: index === line.length - 2 ? SPANS + 1 : SPANS }, (_, step) => {
      const share = step / SPANS
      const blend = (axis: 0 | 1) => {
        const pull = to[axis] - before[axis]
        const drag = after[axis] - from[axis]
        const square = share * share
        const cube = square * share
        return from[axis] * (2 * cube - 3 * square + 1) + to[axis] * (3 * square - 2 * cube) + 0.5 * pull * (cube - 2 * square + share) + 0.5 * drag * (cube - square)
      }
      return [blend(0), blend(1)] as const
    })
  })
const palmLines = palmStrokes.map(curved)

function distanceToLine(line: Line, y: number, z: number) {
  let nearest = 1
  let isLeft = false
  for (let index = 1; index < line.length; index++) {
    const [fromY, fromZ] = line[index - 1]
    const alongY = line[index][0] - fromY
    const alongZ = line[index][1] - fromZ
    const share = clamp(((y - fromY) * alongY + (z - fromZ) * alongZ) / (alongY * alongY + alongZ * alongZ), 0, 1)
    const gapY = y - fromY - alongY * share
    const gapZ = z - fromZ - alongZ * share
    const distance = Math.hypot(gapY, gapZ)
    if (distance >= nearest) continue
    nearest = distance
    isLeft = alongY * gapZ - alongZ * gapY > 0
  }
  return isLeft ? nearest : -nearest
}

export interface HandSpotDetail {
  finger: number
  shares: readonly [number, number, number, number]
  crease: number
  creaseShare: number
  blush: number
  isDorsal: number
}

const fadeOf = (distance: number, reach: number) => Math.exp(-((distance / reach) ** 2))

export function describeHandSpot(x: number, y: number, z: number, facingX: number, facingZ: number): HandSpotDetail {
  const palm = palmDistance(x, y, z, 0)
  let finger = 0
  let nearest = 1
  for (let index = 0; index < FINGER_COUNT; index++) {
    const distance = fingerDistance(index, x, y, z, 0)
    if (distance >= nearest) continue
    nearest = distance
    finger = index
  }
  const { root, direction, lengths } = fingerPlans[finger]
  const along = (x - root[0]) * direction[0] + (y - root[1]) * direction[1] + (z - root[2]) * direction[2]
  const isThumb = finger === FINGER.thumb
  const dorsal = isThumb ? smooth(facingX * 0.6 + facingZ * 0.75, -0.15, 0.45) : smooth(facingX, -0.15, 0.4)
  const membership = isThumb ? 1 - smooth(nearest - palm, 0.0005, 0.0085) : 1
  const rootShare = smooth(along, isThumb ? 0.002 : -0.0125, isThumb ? 0.034 : 0.0125) * membership
  const middleShare = smooth(along, lengths[0] - 0.0068, lengths[0] + 0.0068) * membership
  const tipShare = smooth(along, lengths[0] + lengths[1] - 0.0058, lengths[0] + lengths[1] + 0.0058) * membership
  const isOnFinger = nearest < palm + 0.0004 && along > 0.006
  let crease = 0.02
  let creaseShare = 0
  if (isOnFinger) {
    const atKnuckle = [lengths[0], lengths[0] + lengths[1], isThumb ? 1 : 0.0205].map(place => along - place)
    crease = atKnuckle.reduce((best, gap) => (Math.abs(gap) < Math.abs(best) ? gap : best), 1)
    creaseShare = fadeOf(crease, 0.0052) * smooth(palm - nearest, 0, 0.0035)
  } else if (dorsal < 0.6) {
    crease = palmLines.map(line => distanceToLine(line, y, z)).reduce((best, gap) => (Math.abs(gap) < Math.abs(best) ? gap : best), 1)
    creaseShare = fadeOf(crease, 0.0042) * 0.62
  }
  const reach = lengths[0] + lengths[1] + lengths[2]
  const tipBlush = isOnFinger ? smooth(along, reach - 0.019, reach - 0.002) * 0.75 : 0
  const knuckleBlush = dorsal * (isOnFinger ? fadeOf(along - lengths[0], 0.008) * 0.6 : fadeOf(along, 0.01) * 0.5)
  const palmBlush = (1 - dorsal) * (isOnFinger ? 0.16 : 0.18 + 0.3 * fadeOf(y + 0.078, 0.012))
  return { finger, shares: [1 - rootShare, rootShare * (1 - middleShare), middleShare * (1 - tipShare), tipShare], crease, creaseShare, blush: clamp(tipBlush + knuckleBlush + palmBlush, 0, 1), isDorsal: dorsal }
}

export const handInfluence = (side: Side, { finger, shares }: HandSpotDetail, wrist: Influence): Influence =>
  [
    ...wrist.map(([bone, share]) => [bone, share * shares[0]] as const),
    [fingerBone(side, finger, 0), shares[1]] as const,
    [fingerBone(side, finger, 1), shares[2]] as const,
    [fingerBone(side, finger, 2), shares[3]] as const,
  ].filter(([, share]) => share > 0)
