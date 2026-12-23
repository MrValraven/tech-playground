import type { RestField, Slope } from '../../../../components/portrait/hair/restField'
import { LOOK_SIZE, SHADOW_STRANDS, createStrandSet } from '../../../../components/portrait/hair/strandSet'
import type { StrandSet } from '../../../../components/portrait/hair/strandSet'
import { clamp, mix, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import { LOCK_POINTS, clearTuckedEar } from './lockGrowth'
import type { EarRoom, Lock } from './lockGrowth'
import { fallOrder, hairlineDepth, partingAt, partingStrength, rootDensity } from './scalp'
import type { Scalp } from './scalp'
import { STRANDS_PER_WISP } from './wispPaths'

interface LockFrame {
  lock: Lock
  points: Float32Array
  across: Float32Array
  outward: Float32Array
  width: number
  depth: number
  twist: number
  tufts: Float32Array
  paces: Float32Array
}

const TUFTS = 6
const PACE_STEPS = 96
const EDGE_START = 0.36

function paceLock(points: Float32Array, length: number) {
  const span = length / (LOCK_POINTS - 1)
  const effort = new Float32Array(LOCK_POINTS)
  for (let index = 1; index < LOCK_POINTS; index++) {
    const here = Math.min(index, LOCK_POINTS - 2) * 3
    const bend =
      Math.hypot(
        points[here + 3] - 2 * points[here] + points[here - 3],
        points[here + 4] - 2 * points[here + 1] + points[here - 2],
        points[here + 5] - 2 * points[here + 2] + points[here - 1],
      ) /
      (span * span)
    const nearRoot = smoothstep(0.7, 0, index * span)
    effort[index] = effort[index - 1] + 0.7 + 0.85 * Math.sqrt(Math.min(bend, 6)) + 0.9 * nearRoot
  }
  const total = effort[LOCK_POINTS - 1]
  const paces = new Float32Array(PACE_STEPS + 1)
  let node = 0
  for (let step = 0; step <= PACE_STEPS; step++) {
    const wanted = (step / PACE_STEPS) * total
    while (node < LOCK_POINTS - 2 && effort[node + 1] < wanted) node++
    const between = (wanted - effort[node]) / (effort[node + 1] - effort[node])
    paces[step] = clamp((node + between) / (LOCK_POINTS - 1), 0, 1)
  }
  return paces
}

function frameLock(lock: Lock, random: () => number): LockFrame {
  const across = new Float32Array(LOCK_POINTS * 3)
  const outward = new Float32Array(LOCK_POINTS * 3)
  const { points, outwards } = lock
  for (let index = 0; index < LOCK_POINTS; index++) {
    const before = Math.max(index - 1, 0) * 3
    const after = Math.min(index + 1, LOCK_POINTS - 1) * 3
    const offset = index * 3
    const alongX = points[after] - points[before]
    const alongY = points[after + 1] - points[before + 1]
    const alongZ = points[after + 2] - points[before + 2]
    const crossX = alongY * outwards[offset + 2] - alongZ * outwards[offset + 1]
    const crossY = alongZ * outwards[offset] - alongX * outwards[offset + 2]
    const crossZ = alongX * outwards[offset + 1] - alongY * outwards[offset]
    const crossLength = Math.hypot(crossX, crossY, crossZ) || 1
    const upX = crossY * alongZ - crossZ * alongY
    const upY = crossZ * alongX - crossX * alongZ
    const upZ = crossX * alongY - crossY * alongX
    const upLength = Math.hypot(upX, upY, upZ) || 1
    across.set([crossX / crossLength, crossY / crossLength, crossZ / crossLength], offset)
    outward.set([upX / upLength, upY / upLength, upZ / upLength], offset)
  }
  const tufts = new Float32Array(TUFTS * 3)
  for (let tuft = 0; tuft < TUFTS; tuft++) {
    const turn = ((tuft + random() * 0.7) / TUFTS) * Math.PI * 2
    const reach = 0.35 + 0.55 * random()
    tufts[tuft * 3] = Math.cos(turn) * reach
    tufts[tuft * 3 + 1] = Math.sin(turn) * reach
    tufts[tuft * 3 + 2] = 0.9 + 0.1 * random()
  }
  return {
    lock,
    points,
    across,
    outward,
    width: 0.075 + 0.055 * random(),
    depth: 0.03 + 0.025 * random(),
    twist: (random() - 0.5) * 2.6,
    tufts,
    paces: paceLock(points, lock.length),
  }
}

function drawElevation(random: () => number) {
  return Math.asin(random() * 1.94 - 0.94)
}

function isHiddenBehindTuckedEar(x: number, y: number, z: number) {
  return x > partingAt(z) && z <= -0.02 && z > -0.3 && y < 0.2
}

function drawRoot(scalp: Scalp, random: () => number) {
  for (;;) {
    const azimuth = (random() * 2 - 1) * Math.PI
    const [x, y, z] = scalp.pointAt(azimuth, drawElevation(random), 0.008)
    const raggedness = 0.028 * Math.sin(azimuth * 23) * Math.sin(azimuth * 9 + 1) + 0.03 * random() * random()
    const depthInside = hairlineDepth(x, y, z) - raggedness
    if (depthInside < 0 || (z > 0 && random() > smoothstep(0.01, 0.17, depthInside))) continue
    if (isHiddenBehindTuckedEar(x, y, z)) continue
    if (random() > rootDensity(x, y, z)) continue
    const besideParting = x - partingAt(z)
    if (Math.abs(besideParting) < 0.005 && y > 0.6) continue
    if (besideParting > 0 && z > -0.02 && y < 0.09) continue
    return [x, y, z] as const
  }
}

function drawEdgeRoot(scalp: Scalp, random: () => number) {
  for (;;) {
    const azimuth = (random() * 2 - 1) * 1.05
    const [x, y, z] = scalp.pointAt(azimuth, 0.2 + random() * 0.9, 0.001)
    const depth = hairlineDepth(x, y, z)
    if (depth > -0.005 && depth < 0.16 && random() < smoothstep(-0.02, 0.07, depth) && Math.abs(x - partingAt(z)) > 0.006) {
      return [x, y, z] as const
    }
  }
}

export function plantLockRoots(scalp: Scalp, count: number, random: () => number) {
  const roots: (readonly [number, number, number])[] = []
  while (roots.length < count) {
    let best = drawRoot(scalp, random)
    let bestGap = -1
    for (let candidate = 0; candidate < 7; candidate++) {
      const option = candidate === 0 ? best : drawRoot(scalp, random)
      let gap = Infinity
      for (const root of roots) {
        const distance = (root[0] - option[0]) ** 2 + (root[1] - option[1]) ** 2 + (root[2] - option[2]) ** 2
        if (distance < gap) gap = distance
      }
      gap *= rootDensity(option[0], option[1], option[2])
      if (gap > bestGap) {
        best = option
        bestGap = gap
      }
    }
    roots.push(best)
  }
  return roots
}

const NEIGHBOURS = 3
const slope: Slope = { x: 0, y: 0, z: 0 }
const earRoom: EarRoom = { height: 0, depth: 0 }

function findNeighbours(frames: readonly LockFrame[], x: number, y: number, z: number, nearest: LockFrame[], closeness: Float64Array) {
  const isTucked = x > partingAt(z)
  const order = fallOrder(x, y, z)
  const isSplit = partingStrength(z) > 0.45
  closeness.fill(Infinity)
  for (const frame of frames) {
    const { root, fall } = frame.lock
    if (fall.isTucked !== isTucked && isSplit) continue
    const gap =
      (root[0] - x) ** 2 + (root[1] - y) ** 2 + (root[2] - z) ** 2 + 0.12 * (fall.order - order) ** 2 + (fall.isTucked === isTucked ? 0 : 0.004)
    if (gap >= closeness[NEIGHBOURS - 1]) continue
    let slot = NEIGHBOURS - 1
    while (slot > 0 && closeness[slot - 1] > gap) {
      closeness[slot] = closeness[slot - 1]
      nearest[slot] = nearest[slot - 1]
      slot--
    }
    closeness[slot] = gap
    nearest[slot] = frame
  }
  let total = 0
  for (let slot = 0; slot < NEIGHBOURS; slot++) {
    closeness[slot] = closeness[slot] === Infinity ? 0 : 1 / (closeness[slot] + 0.0006)
    total += closeness[slot]
  }
  for (let slot = 0; slot < NEIGHBOURS; slot++) closeness[slot] /= total
}

export interface Groom {
  locks: readonly Lock[]
  wisps: readonly Lock[]
  scalp: Scalp
  field: RestField
  random: () => number
}

export function weaveStrands(groom: Groom, strandCount: number, pointsPerStrand: number, isLoose: boolean): StrandSet {
  const { locks, wisps, scalp, field, random } = groom
  const set = createStrandSet(strandCount, pointsPerStrand)
  const { places, looks, exposures } = set
  const frames = locks.map(lock => frameLock(lock, random))
  const wispFrames = wisps.map(wisp => ({ ...frameLock(wisp, random), width: 0.06, depth: 0.025 }))
  const nearest: LockFrame[] = [frames[0], frames[0], frames[0]]
  const closeness = new Float64Array(NEIGHBOURS)

  for (let strand = 0; strand < strandCount; strand++) {
    const wisp = isLoose ? wispFrames[Math.floor(strand / STRANDS_PER_WISP)] : undefined
    const isEdge = isLoose && !wisp && strand > strandCount * EDGE_START
    const [rootX, rootY, rootZ] = wisp ? besideRoot(wisp.lock, random) : isEdge ? drawEdgeRoot(scalp, random) : drawRoot(scalp, random)
    if (wisp) {
      nearest.fill(wisp)
      closeness.fill(1 / NEIGHBOURS)
    } else {
      findNeighbours(frames, rootX, rootY, rootZ, nearest, closeness)
    }
    const own = nearest[0]
    const { lock } = own
    const tuft = Math.floor(random() * TUFTS)
    const tuftReach = own.tufts[tuft * 3 + 2]
    const turn = random() * Math.PI * 2
    const isTidy = !isLoose && strand < SHADOW_STRANDS && random() < 0.75
    const spread = Math.sqrt(random()) * (isTidy ? 0.6 : 1)
    const isFlyaway = isLoose && !isEdge
    const isFiller = !isTidy && !isFlyaway && random() < 0.25 && lock.fall.layer < 0.62
    const ownAcross = own.tufts[tuft * 3] * 0.78 + Math.cos(turn) * spread * 0.36
    const ownOutward = own.tufts[tuft * 3 + 1] * 0.78 + Math.sin(turn) * spread * 0.36 - (isFiller ? 0.7 : 0)
    const wildness = wisp ? 0.008 + 0.014 * random() : isFlyaway ? 0.03 + 0.06 * random() : 0.006 + 0.012 * random()
    const wildTurn = random() * 20
    const wildPace = 2 + random() * 3.5
    const reach = clamp(tuftReach * (0.86 + 0.14 * Math.sqrt(random())) * (isFlyaway ? 0.5 + 0.5 * random() : 1), 0.2, 1)
    const earMargin = 0.05 * random() * random()
    const gather = isFlyaway ? 0.6 : 0.9 + 0.1 * random()
    const start = strand * pointsPerStrand * 4
    exposures[strand] = isFlyaway ? 1 : isFiller ? 0.45 : mix(0.4, 1, smoothstep(-0.85, 0.75, ownOutward + 0.25 * (random() - 0.5)))

    let rootOffsetX = rootX
    let rootOffsetY = rootY
    let rootOffsetZ = rootZ
    for (let slot = 0; slot < NEIGHBOURS; slot++) {
      rootOffsetX -= closeness[slot] * nearest[slot].points[0]
      rootOffsetY -= closeness[slot] * nearest[slot].points[1]
      rootOffsetZ -= closeness[slot] * nearest[slot].points[2]
    }

    for (let index = 0; index < pointsPerStrand; index++) {
      const progress = index / (pointsPerStrand - 1)
      const paceStep = Math.min(Math.floor(progress * PACE_STEPS), PACE_STEPS - 1)
      const paced = mix(own.paces[paceStep], own.paces[paceStep + 1], progress * PACE_STEPS - paceStep)
      const share = paced * reach
      const position = share * (LOCK_POINTS - 1)
      const node = Math.min(Math.floor(position), LOCK_POINTS - 2)
      const between = position - node
      const low = node * 3
      const settle = 1 - smoothstep(0.02, 0.3, share)
      let blendX = rootOffsetX * settle
      let blendY = rootOffsetY * settle
      let blendZ = rootOffsetZ * settle
      for (let slot = 0; slot < NEIGHBOURS; slot++) {
        const weight = closeness[slot]
        if (weight === 0) continue
        const { points } = nearest[slot]
        blendX += weight * (points[low] + (points[low + 3] - points[low]) * between)
        blendY += weight * (points[low + 1] + (points[low + 4] - points[low + 1]) * between)
        blendZ += weight * (points[low + 2] + (points[low + 5] - points[low + 2]) * between)
      }
      const taper = smoothstep(0, 0.28, share) * (1 - 0.84 * smoothstep(0.45, 1, share / tuftReach))
      const twisting = own.twist * share
      const cosine = Math.cos(twisting)
      const sine = Math.sin(twisting)
      const wander = Math.sin(share * wildPace * 2 + wildTurn) * wildness * smoothstep(0.02, 0.25, share)
      const acrossShift = (ownAcross * cosine - ownOutward * sine) * own.width * taper + wander
      const outwardShift =
        (ownAcross * sine + ownOutward * cosine) * own.depth * taper * mix(0.35, 1, smoothstep(0.08, 0.26, share)) +
        Math.cos(share * wildPace * 1.6 + wildTurn * 1.7) * wildness * 0.6 * smoothstep(isFlyaway ? 0.02 : 0.1, 0.3, share) +
        (isFlyaway ? wildness * 0.7 * smoothstep(0, 0.4, share) : 0)
      const lockX = own.points[low] + (own.points[low + 3] - own.points[low]) * between
      const lockY = own.points[low + 1] + (own.points[low + 4] - own.points[low + 1]) * between
      const lockZ = own.points[low + 2] + (own.points[low + 5] - own.points[low + 2]) * between
      const gathered = gather * smoothstep(0.04, 0.42, share)
      const { across, outward } = own
      const acrossLow = acrossShift * (1 - between)
      const acrossHigh = acrossShift * between
      const outwardLow = outwardShift * (1 - between)
      const outwardHigh = outwardShift * between
      const high = low + 3
      let x = mix(blendX, lockX, gathered) + across[low] * acrossLow + across[high] * acrossHigh + outward[low] * outwardLow + outward[high] * outwardHigh
      let y =
        mix(blendY, lockY, gathered) + across[low + 1] * acrossLow + across[high + 1] * acrossHigh + outward[low + 1] * outwardLow + outward[high + 1] * outwardHigh
      let z =
        mix(blendZ, lockZ, gathered) + across[low + 2] * acrossLow + across[high + 2] * acrossHigh + outward[low + 2] * outwardLow + outward[high + 2] * outwardHigh
      if (index > 0) {
        const clearance = mix(0.013, 0.018, smoothstep(0, 0.06, share))
        const distance = field.slopeAt(x, y, z, slope)
        if (distance < clearance) {
          x += slope.x * (clearance - distance)
          y += slope.y * (clearance - distance)
          z += slope.z * (clearance - distance)
        }
        if (lock.fall.isTucked) {
          clearTuckedEar(x, y, z, earMargin, earRoom)
          y = earRoom.height
          z = earRoom.depth
        }
      }
      const offset = start + index * 4
      places[offset] = x
      places[offset + 1] = y
      places[offset + 2] = z
      places[offset + 3] = 0.3 * Math.pow(clamp((share * lock.length - 0.8) / 4, 0, 1), 1.4) * (isFlyaway ? 1.4 : 1)
    }

    const look = strand * LOOK_SIZE
    const isAboveTuck = lock.fall.isTucked && rootZ > -0.05 && rootZ < 0.6
    const depthInside = Math.min(hairlineDepth(rootX, rootY, rootZ), isAboveTuck ? rootY - 0.09 : 1)
    const fineness = rootZ > -0.05 ? mix(0.42, 1, smoothstep(0, 0.2, depthInside)) : 1
    const edgeFineness = lock.fall.isTucked ? 1 : mix(0.5, 1, smoothstep(0, 0.14, lock.fall.order))
    looks[look] = clamp(0.35 + 0.35 * (lock.phase - 0.5) + 0.5 * (random() - 0.5), 0, 1)
    looks[look + 1] = (wisp ? 0.0013 + 0.0008 * random() : isEdge ? 0.0026 + 0.0012 * random() : isFlyaway ? 0.003 : isFiller ? 0.0095 : (0.005 + 0.0036 * random()) * fineness * edgeFineness) * (isTidy ? 1 : -1)
    looks[look + 2] = lock.phase * 6.28 + 0.5 * random()
    looks[look + 3] = random()
  }
  return set
}

function besideRoot({ root }: Lock, random: () => number) {
  const drift = (random() - 0.5) * 0.09
  return [root[0] - drift * 0.5, root[1] + drift, root[2] + drift * 0.3] as const
}

function drawHairlineRoot(scalp: Scalp, random: () => number) {
  for (;;) {
    const azimuth = (random() * 2 - 1) * Math.PI
    const root = scalp.pointAt(azimuth, drawElevation(random), -0.003)
    const depth = hairlineDepth(root[0], root[1], root[2])
    const around = Math.abs(azimuth)
    const isBehindEar = around > 1.6 && around < 2.5
    const isBesideTuck = azimuth > 0.98 && azimuth < 1.8
    if (depth < -0.07 || depth > 0.12 || (isBesideTuck && root[1] < 0.06) || (isBehindEar && azimuth > 0)) continue
    if (random() > smoothstep(-0.075, 0.05, depth) ** 1.6 * (isBehindEar ? 0.3 : 1)) continue
    return { root, azimuth, depth }
  }
}

export function growShortHairs(scalp: Scalp, field: RestField, strandCount: number, pointsPerStrand: number, random: () => number): StrandSet {
  const set = createStrandSet(strandCount, pointsPerStrand)
  const { places, looks } = set
  for (let strand = 0; strand < strandCount; strand++) {
    const { root, azimuth, depth } = drawHairlineRoot(scalp, random)
    let [x, y, z] = root
    const isTucked = x > partingAt(z)
    const mirror = isTucked ? 1 : -1
    const around = Math.abs(azimuth)
    const isSideburn = around > 0.95 && around < 1.6
    const isSweptBack = isTucked && around > 0.95 && around < 1.8 && (around > 1.1 || random() < 0.6)
    const length = (isSideburn ? 0.16 + 0.26 * random() * random() : 0.05 + 0.13 * random() + 0.1 * smoothstep(0, 0.08, depth) * random()) * (around > 2 ? 1.4 : 1)
    const downward = smoothstep(0.5, 1.15, around)
    const curl = (random() - 0.5) * 2.6
    const stray = random() + random() - 1
    const headingX = mirror * mix(0.8, 0.12, downward) + stray * 0.35
    let headingY = isSweptBack ? 0.12 : mix(0.3, -1, downward) + stray * mix(0.4, 0.25, downward)
    let headingZ = isSweptBack ? -1 : (isTucked ? -0.7 : -0.55) + (random() - 0.5) * 0.2
    const step = length / (pointsPerStrand - 1)
    const start = strand * pointsPerStrand * 4
    for (let index = 0; index < pointsPerStrand; index++) {
      places[start + index * 4] = x
      places[start + index * 4 + 1] = y
      places[start + index * 4 + 2] = z
      places[start + index * 4 + 3] = 0.02 * (index / pointsPerStrand) ** 2
      const progress = index / (pointsPerStrand - 1)
      const headingLength = Math.hypot(headingX, headingY, headingZ) || 1
      x += (headingX / headingLength) * step
      y += (headingY / headingLength) * step
      z += (headingZ / headingLength) * step
      const lift = 0.004 + 0.012 * Math.sin(Math.min(progress * 2.2, 1.6))
      const distance = field.slopeAt(x, y, z, slope)
      x += slope.x * (lift - distance) * 0.8
      y += slope.y * (lift - distance) * 0.8
      z += slope.z * (lift - distance) * 0.8
      headingY += curl * 0.05 - 0.06 * downward * (isSweptBack ? 0.3 : 1)
      headingZ -= 0.05
    }
    const look = strand * LOOK_SIZE
    looks[look] = 0.45 + 0.55 * random()
    looks[look + 1] = mix(0.0011, 0.0024, smoothstep(-0.06, 0.08, depth)) * (0.75 + 0.5 * random())
    looks[look + 2] = random() * 6.28
    looks[look + 3] = random()
  }
  return set
}
