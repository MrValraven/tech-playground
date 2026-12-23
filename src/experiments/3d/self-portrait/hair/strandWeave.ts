import type { RestField, Slope } from '../../../../components/portrait/hair/restField'
import { LOOK_SIZE, SHADOW_STRANDS, createStrandSet } from '../../../../components/portrait/hair/strandSet'
import type { StrandSet } from '../../../../components/portrait/hair/strandSet'
import { clamp, mix, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { combAt } from './combing'
import { LOCK_POINTS } from './lockGrowth'
import type { Lock } from './lockGrowth'
import { azimuthAt } from './scalpMap'
import type { ScalpMap } from './scalpMap'

interface Root {
  place: Point
  depth: number
}

const TUFTS = 5
const slope: Slope = { x: 0, y: 0, z: 0 }
const comb: Slope = { x: 0, y: 0, z: 0 }

function raggedness(azimuth: number) {
  return 0.012 * Math.sin(azimuth * 13 + 0.8) + 0.009 * Math.sin(azimuth * 31 + 2.1) + 0.006 * Math.sin(azimuth * 67)
}

function crownCloseness([x, y, z]: Point) {
  return smoothstep(0.85, 0.35, Math.hypot(x * 0.8, z + 0.5)) * smoothstep(0.5, 0.95, y)
}

function combedFlatness([x, , z]: Point) {
  return Math.max(smoothstep(0, -0.45, z), smoothstep(0.35, 0.6, Math.abs(x)))
}

function drawRoot(scalp: ScalpMap, random: () => number): Root {
  for (;;) {
    const azimuth = (random() * 2 - 1) * Math.PI
    const place = scalp.pointAt(azimuth, Math.asin(mix(-0.78, 1, random())), 0.002)
    const depth = scalp.depthInside(...place) - raggedness(azimuth) - 0.035 * random() * random()
    if (depth < 0) continue
    const isAtFront = Math.abs(azimuth) < 1.2
    if (random() > smoothstep(-0.01, isAtFront ? 0.075 : 0.12, depth)) continue
    if (random() > mix(0.62, 1, crownCloseness(place))) continue
    return { place, depth }
  }
}

export function plantRoots(scalp: ScalpMap, count: number, random: () => number) {
  const roots: Root[] = []
  while (roots.length < count) {
    let best = drawRoot(scalp, random)
    let bestGap = -1
    for (let candidate = 0; candidate < 6; candidate++) {
      const option = candidate === 0 ? best : drawRoot(scalp, random)
      let gap = Infinity
      for (const { place } of roots) {
        gap = Math.min(gap, (place[0] - option.place[0]) ** 2 + (place[1] - option.place[1]) ** 2 + (place[2] - option.place[2]) ** 2)
      }
      if (gap > bestGap) {
        best = option
        bestGap = gap
      }
    }
    roots.push(best)
  }
  return roots
}

function findLock(locks: readonly Lock[], [x, y, z]: Point, scatter: number, random: () => number) {
  let nearest = locks[0]
  let nearestGap = Infinity
  for (const lock of locks) {
    const { root } = lock
    const gap = ((root[0] - x) ** 2 + (root[1] - y) ** 2 + (root[2] - z) ** 2) * (1 + scatter * random())
    if (gap < nearestGap) {
      nearest = lock
      nearestGap = gap
    }
  }
  return nearest
}

export interface Groom {
  locks: readonly Lock[]
  scalp: ScalpMap
  field: RestField
  random: () => number
}

export function weaveStrands({ locks, scalp, field, random }: Groom, strandCount: number, pointsPerStrand: number, isLoose: boolean): StrandSet {
  const set = createStrandSet(strandCount, pointsPerStrand)
  const { places, looks, exposures } = set
  const denseLocks = locks.filter(({ airiness }) => airiness < 0.5)
  const tufts = new Map(
    locks.map(lock => [
      lock,
      Array.from({ length: TUFTS }, (_, tuft) => {
        const turn = ((tuft + random() * 0.8) / TUFTS) * Math.PI * 2
        const reach = mix(0.3, 1, random())
        return { across: Math.cos(turn) * reach, outward: Math.sin(turn) * reach * 0.7, length: mix(0.8, 1, random()) }
      }),
    ]),
  )

  for (let strand = 0; strand < strandCount; strand++) {
    let root = drawRoot(scalp, random)
    while (isLoose && random() < 0.85 * combedFlatness(root.place)) root = drawRoot(scalp, random)
    const { place, depth } = root
    const lock = findLock(random() < 0.35 ? denseLocks : locks, place, isLoose ? 3 : 0.8, random)
    const tuft = tufts.get(lock)![Math.floor(random() * TUFTS)]
    const spin = random() * Math.PI * 2
    const spread = Math.sqrt(random())
    const isAiry = lock.airiness >= 0.5
    const fanAcross = isAiry ? (random() - 0.5) * 0.3 : 0
    const fanOutward = isAiry ? (random() - 0.35) * 0.16 : 0
    const isCombedFlat = combedFlatness(place)
    const gather = isLoose || isAiry ? mix(0.1, 0.6, random()) : mix(mix(0.72, 0.97, random()), mix(0.2, 0.65, random()), isCombedFlat)
    const reach = clamp(tuft.length * mix(isAiry ? 0.45 : mix(0.78, 0.5, isCombedFlat), 1, Math.sqrt(random())) * (isLoose ? mix(0.7, 1.1, random()) : 1), 0, 1)
    const wildness = isLoose ? mix(0.02, mix(0.07, 0.04, isCombedFlat), random()) : mix(0.004, 0.016, random()) * smoothstep(0.08, 0.4, lock.length)
    const wildTurn = random() * 20
    const wildPace = mix(3, 7, random())
    const offsetX = place[0] - lock.root[0]
    const offsetY = place[1] - lock.root[1]
    const offsetZ = place[2] - lock.root[2]
    const isFrontRow = smoothstep(0.16, 0.02, depth) * smoothstep(0.2, 0.4, place[2])
    const lean = (random() - 0.5) * (isFrontRow * 0.11 + 0.02 * smoothstep(0.08, 0.4, lock.length))
    const outwardness = tuft.outward + Math.sin(spin) * spread * 0.35
    exposures[strand] = isLoose ? 1 : mix(0.5, 1, smoothstep(-0.8, 0.5, outwardness + (lock.layer - 0.8)))

    for (let index = 0; index < pointsPerStrand; index++) {
      const progress = index / (pointsPerStrand - 1)
      const share = progress * reach
      const position = share * (LOCK_POINTS - 1)
      const node = Math.min(Math.floor(position), LOCK_POINTS - 2)
      const between = position - node
      const low = node * 3
      const high = low + 3
      const keep = 1 - gather * smoothstep(0.05, 0.75, share)
      const bunch = smoothstep(0, 0.35, share) * (1 - mix(0.75, 0.35, isCombedFlat) * smoothstep(0.5, 1, progress))
      const wander = wildness * smoothstep(0, 0.5, share)
      const acrossShift = (tuft.across + Math.cos(spin) * spread * 0.45) * lock.width * bunch + Math.sin(share * wildPace + wildTurn) * wander + lean * smoothstep(0, 0.35, share) + fanAcross * share * share
      const outwardShift = outwardness * lock.width * bunch * mix(1, 0.5, isCombedFlat) + (Math.cos(share * wildPace * 0.8 + wildTurn * 1.7) * 0.7 + (isLoose ? 0.5 : 0)) * wander + fanOutward * share * share
      const at = (axis: 0 | 1 | 2, offset: number) =>
        mix(lock.points[low + axis], lock.points[high + axis], between) +
        offset * keep +
        mix(lock.across[low + axis], lock.across[high + axis], between) * acrossShift +
        mix(lock.outward[low + axis], lock.outward[high + axis], between) * outwardShift
      let x = at(0, offsetX)
      let y = at(1, offsetY)
      let z = at(2, offsetZ)
      if (index > 0) {
        const clearance = 0.008 + 0.01 * spread
        const distance = field.slopeAt(x, y, z, slope)
        if (distance < clearance) {
          x += slope.x * (clearance - distance)
          y += slope.y * (clearance - distance)
          z += slope.z * (clearance - distance)
        }
      }
      const offset = (strand * pointsPerStrand + index) * 4
      places[offset] = x
      places[offset + 1] = y
      places[offset + 2] = z
      places[offset + 3] = (isLoose ? 0.09 : 0.055) * lock.length * progress * progress
    }

    const isAtFront = smoothstep(1.25, 0.95, Math.abs(azimuthAt(place[0], place[2])))
    const fineness = mix(1, mix(0.45, 1, smoothstep(0, 0.14, depth)), isAtFront)
    const isShadowing = !isLoose && !isAiry && strand < SHADOW_STRANDS && depth > 0.2 * isAtFront
    const look = strand * LOOK_SIZE
    looks[look] = clamp(0.3 + 0.5 * (lock.phase - 0.5) + 0.6 * (random() - 0.5), 0, 1)
    looks[look + 1] = (isLoose || isAiry ? mix(0.0017, 0.0031, random()) : mix(0.0034, 0.006, random()) * fineness) * (isShadowing ? 1 : -1)
    looks[look + 2] = lock.phase * 6.28 + 0.6 * random()
    looks[look + 3] = random()
  }
  return set
}

function drawEdgeRoot(scalp: ScalpMap, random: () => number) {
  for (;;) {
    const azimuth = (random() * 2 - 1) * Math.PI
    const place = scalp.pointAt(azimuth, Math.asin(mix(-0.78, 1, random())), -0.002)
    const depth = scalp.depthInside(...place) - raggedness(azimuth)
    if (Math.abs(azimuth) > 1.25 && random() < 0.5) continue
    if (depth > -0.045 && depth < 0.11 && random() < smoothstep(-0.05, 0.035, depth) ** 1.4) return { place, depth, around: Math.abs(azimuth) }
  }
}

export function growEdgeHairs(scalp: ScalpMap, field: RestField, strandCount: number, pointsPerStrand: number, random: () => number): StrandSet {
  const set = createStrandSet(strandCount, pointsPerStrand)
  const { places, looks } = set
  for (let strand = 0; strand < strandCount; strand++) {
    const { place, depth, around } = drawEdgeRoot(scalp, random)
    let [x, y, z] = place
    const isAtFront = around < 1.2
    const length = isAtFront ? mix(0.05, 0.16, random()) + 0.24 * smoothstep(-0.03, 0.07, depth) * random() : mix(0.08, 0.2, random())
    const step = length / (pointsPerStrand - 1)
    const stray = (random() - 0.5) * (isAtFront ? 1.3 : 0.7)
    const lift = isAtFront ? mix(0.25, 0.75, random()) : mix(0.1, 0.3, random())
    const curl = (random() - 0.5) * 0.25
    for (let index = 0; index < pointsPerStrand; index++) {
      const progress = index / (pointsPerStrand - 1)
      const offset = (strand * pointsPerStrand + index) * 4
      places[offset] = x
      places[offset + 1] = y
      places[offset + 2] = z
      places[offset + 3] = 0.01 * progress * progress
      const distance = field.slopeAt(x, y, z, slope)
      combAt(x, y, z, comb)
      const into = comb.x * slope.x + comb.y * slope.y + comb.z * slope.z
      const alongX = comb.x - slope.x * into
      const alongY = comb.y - slope.y * into
      const alongZ = comb.z - slope.z * into
      const turned = stray + curl * index
      const climb = lift * mix(1.4, 0.2, progress) + (distance < 0.006 ? 0.4 : 0)
      const headingX = alongX + (alongY * slope.z - alongZ * slope.y) * turned + slope.x * climb
      const headingY = alongY + (alongZ * slope.x - alongX * slope.z) * turned + slope.y * climb
      const headingZ = alongZ + (alongX * slope.y - alongY * slope.x) * turned + slope.z * climb
      const headingLength = Math.hypot(headingX, headingY, headingZ) || 1
      x += (headingX / headingLength) * step
      y += (headingY / headingLength) * step
      z += (headingZ / headingLength) * step
    }
    const look = strand * LOOK_SIZE
    looks[look] = mix(0.3, 0.9, random())
    looks[look + 1] = mix(0.0011, 0.0026, smoothstep(-0.04, 0.07, depth)) * mix(0.75, 1.25, random())
    looks[look + 2] = random() * 6.28
    looks[look + 3] = random()
  }
  return set
}
