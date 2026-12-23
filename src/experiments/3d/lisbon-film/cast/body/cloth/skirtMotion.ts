import { Vector3 } from 'three'
import type { Physique } from '../../../../alfama-tram/people/physique'
import type { Bones } from '../bones'
import { BONE, LEG_BONE, legBone } from '../skeleton'
import type { Side } from '../skeleton'
import { torsoInfluence } from '../tailoring/influences'
import type { Influence } from '../tailoring/influences'
import type { TorsoShape } from '../tailoring/torsoShape'
import { clamp, smooth } from '../turning'
import { SkirtThreads } from './skirtThreads'
import { PINNED_ROWS, planSkirt, planSkirtLimbs, SKIRT_COLUMNS, SKIRT_ROWS } from './skirtPlan'

const COUNT = SKIRT_COLUMNS * SKIRT_ROWS
const LONGEST_SUBSTEP = 1 / 110
const PASSES = 4
const GRAVITY = 9.8
const DRAG = 1.7
const CARRIED_AIR = 0.72
const SHAPE_PULL = 15
const SETTLING_STEPS = 34
const SETTLING_SPEED = 1.1
const QUICKEST = 7
const CLINGING = 9
const FASTEST_SPIN = 3.4
const SHARPEST_CUT = 0.9
const LONGEST_CUT = 0.03
const FASTEST_TRAVEL = 4.5
const HIGHEST_BILLOW = 0.13
const UNTANGLING = 7
const LEAST_LAP = 0.35
const LAP_WIDTH = 0.84
const LAP_FRONT = 0.5
const LAP_BACK = 0.36
const LAP_HOLD = 26

export interface Seat {
  level: number
  x: number
  z: number
  heading: number
  depth: number
}

const UPRIGHT = new Vector3(0, 1, 0)
const place = new Vector3()
const leftward = new Vector3()
const rightward = new Vector3()
const lowered = new Vector3()
const thighAxis = new Vector3()
const draped = new Vector3()
const beside = new Vector3()

export class SkirtMotion {
  readonly spots = new Float32Array(COUNT * 3)
  private readonly before = new Float32Array(COUNT * 3)
  private readonly speeds = new Float32Array(COUNT * 3)
  private readonly goals = new Float32Array(COUNT * 3)
  private readonly rest: Vector3[]
  private readonly limbs: ReturnType<typeof planSkirtLimbs>
  private readonly limbSpots = new Float64Array(4 * 6)
  private readonly touching = new Uint8Array(COUNT)
  private readonly isSeated = new Uint8Array(COUNT)
  private readonly threads: SkirtThreads
  private readonly pinned: Influence[]
  private readonly scale: number
  private readonly waist: number
  private readonly knee: number
  private isPlaced = false
  private lift = 0
  private elapsed = 0
  readonly wind = new Vector3()
  private readonly air = new Vector3()
  private readonly lastPelvis = new Vector3()
  private lastHeading = 0
  floor = -Infinity

  constructor(physique: Physique, bodice: TorsoShape) {
    this.scale = physique.scale
    this.waist = physique.waist
    this.knee = physique.knee
    this.rest = planSkirt(physique, bodice)
    this.limbs = planSkirtLimbs(physique)
    const { rest } = this
    const influenceAt = torsoInfluence(physique)
    this.pinned = rest.slice(0, SKIRT_COLUMNS * PINNED_ROWS).map(({ x, y, z }) => influenceAt(x, y, z))
    this.threads = new SkirtThreads(rest)
  }

  reset() {
    this.isPlaced = false
    this.elapsed = 0
    this.speeds.fill(0)
    this.wind.set(0, 0, 0)
  }

  replace() {
    this.isPlaced = false
  }

  carry(offset: Vector3) {
    this.lastPelvis.add(offset)
    const { spots } = this
    for (let slot = 0; slot < spots.length; slot += 3) {
      spots[slot] += offset.x
      spots[slot + 1] += offset.y
      spots[slot + 2] += offset.z
    }
  }

  private swivel(angle: number) {
    const { spots, speeds, lastPelvis } = this
    const cosine = Math.cos(angle)
    const sine = Math.sin(angle)
    for (let slot = 0; slot < spots.length; slot += 3) {
      const x = spots[slot] - lastPelvis.x
      const z = spots[slot + 2] - lastPelvis.z
      spots[slot] = lastPelvis.x + x * cosine + z * sine
      spots[slot + 2] = lastPelvis.z - x * sine + z * cosine
      const speedX = speeds[slot]
      speeds[slot] = speedX * cosine + speeds[slot + 2] * sine
      speeds[slot + 2] = speeds[slot + 2] * cosine - speedX * sine
    }
  }

  private legLift(bones: Bones, side: Side) {
    const pelvisUp = lowered.copy(UPRIGHT).applyQuaternion(bones.turns[BONE.pelvis])
    return smooth(thighAxis.copy(UPRIGHT).applyQuaternion(bones.turns[legBone(side, LEG_BONE.thigh)]).angleTo(pelvisUp), 0.65, 1.25)
  }

  private followLeg(bones: Bones, side: Side, restPlace: Vector3, target: Vector3) {
    const { knee, scale } = this
    bones.carry(legBone(side, LEG_BONE.thigh), restPlace, target)
    const shinShare = smooth(knee + 0.1 * scale - restPlace.y, 0, 0.2 * scale)
    return shinShare > 0 ? target.lerp(bones.carry(legBone(side, LEG_BONE.shin), restPlace, lowered), shinShare) : target
  }

  private readBody(bones: Bones) {
    const { goals, rest, waist, scale } = this
    const lift = (this.legLift(bones, 'left') + this.legLift(bones, 'right')) / 2
    this.lift = lift
    for (let index = 0; index < COUNT; index++) {
      const restPlace = rest[index]
      if (index < SKIRT_COLUMNS * PINNED_ROWS) {
        place.set(0, 0, 0)
        for (const [bone, share] of this.pinned[index]) place.addScaledVector(bones.carry(bone, restPlace, beside), share)
      } else {
        bones.carry(BONE.pelvis, restPlace, place)
      }
      if (index >= SKIRT_COLUMNS * PINNED_ROWS && lift > 0) {
        const legShare = smooth(waist - 0.12 * scale - restPlace.y, 0, 0.16 * scale) * lift
        draped.set(restPlace.x * LAP_WIDTH, restPlace.y, restPlace.z > 0 ? restPlace.z * LAP_FRONT : restPlace.z * LAP_BACK)
        this.followLeg(bones, 'left', draped, leftward)
        this.followLeg(bones, 'right', draped, rightward)
        place.lerp(rightward.lerp(leftward, smooth(restPlace.x, -0.12 * scale, 0.12 * scale)), legShare)
      }
      goals[index * 3] = place.x
      goals[index * 3 + 1] = place.y
      goals[index * 3 + 2] = place.z
    }
    this.limbs.forEach(({ bone, from, to }, index) => {
      bones.carry(bone, from, place).toArray(this.limbSpots, index * 6)
      bones.carry(bone, to, place).toArray(this.limbSpots, index * 6 + 3)
    })
  }

  advance(bones: Bones, bench: Seat | null, frameTime: number) {
    this.readBody(bones)
    const seat = this.lift > LEAST_LAP ? bench : null
    const pelvis = bones.spots[BONE.pelvis]
    thighAxis.set(0, 0, 1).applyQuaternion(bones.turns[BONE.pelvis])
    const heading = Math.atan2(thighAxis.x, thighAxis.z)
    const turned = Math.atan2(Math.sin(heading - this.lastHeading), Math.cos(heading - this.lastHeading))
    this.lastHeading = heading
    if (Math.abs(turned) > SHARPEST_CUT || pelvis.distanceTo(this.lastPelvis) > LONGEST_CUT + FASTEST_TRAVEL * frameTime) this.isPlaced = false
    const outrun = turned - clamp(turned, -FASTEST_SPIN * frameTime, FASTEST_SPIN * frameTime)
    if (this.isPlaced && outrun !== 0) this.swivel(outrun)
    if (this.isPlaced) this.air.copy(pelvis).sub(this.lastPelvis).multiplyScalar(CARRIED_AIR / frameTime)
    else this.air.set(0, 0, 0)
    this.lastPelvis.copy(pelvis)
    if (!this.isPlaced) {
      this.spots.set(this.goals)
      this.speeds.fill(0)
      this.isPlaced = true
      for (let step = 0; step < SETTLING_STEPS; step++) this.step(LONGEST_SUBSTEP * 1.6, seat, 6, SETTLING_SPEED)
    }
    const substeps = Math.max(1, Math.ceil(frameTime / LONGEST_SUBSTEP - 0.001))
    for (let substep = 0; substep < substeps; substep++) this.step(frameTime / substeps, seat, DRAG, QUICKEST)
  }

  private step(seconds: number, seat: Seat | null, drag: number, quickest: number) {
    const { spots, before, speeds, goals, wind, air, touching } = this
    this.elapsed += seconds
    const loose = Math.exp(-drag * seconds)
    const clinging = Math.exp(-(drag + CLINGING) * seconds)
    const free = PINNED_ROWS * SKIRT_COLUMNS
    before.set(spots)
    spots.set(goals.subarray(0, free * 3))
    for (let index = free; index < COUNT; index++) {
      const slot = index * 3
      const lowness = Math.floor(index / SKIRT_COLUMNS) / SKIRT_ROWS
      const flutter = Math.sin(this.elapsed * 7.3 + index * 0.9) * 0.5 + Math.sin(this.elapsed * 4.1 + index * 0.23) * 0.5 + 0.9
      const kept = touching[index] > 0 ? clinging : loose
      const pull = SHAPE_PULL * (1.25 - lowness * 0.6)
      speeds[slot] = air.x + (speeds[slot] - air.x + ((goals[slot] - spots[slot]) * pull + wind.x * flutter) * seconds) * kept
      speeds[slot + 1] = air.y + (speeds[slot + 1] - air.y + (wind.y * flutter - GRAVITY) * seconds) * kept
      speeds[slot + 2] = air.z + (speeds[slot + 2] - air.z + ((goals[slot + 2] - spots[slot + 2]) * pull + wind.z * flutter) * seconds) * kept
      for (let axis = 0; axis < 3; axis++) spots[slot + axis] += speeds[slot + axis] * seconds
    }
    touching.fill(0)
    for (let pass = 0; pass < PASSES; pass++) {
      this.threads.hold(spots, pass % 2 === 0)
      this.stayOutside(seat)
    }
    if (this.lift > 0) {
      const held = this.lift * (1 - Math.exp(-LAP_HOLD * seconds))
      for (let slot = free * 3; slot < spots.length; slot++) spots[slot] += (goals[slot] - spots[slot]) * held
      this.stayOutside(seat)
    }
    const untangled = (1 - this.lift) * (1 - Math.exp(-UNTANGLING * seconds))
    for (let slot = free * 3; slot < spots.length; slot += 3) {
      const billow = spots[slot + 1] - goals[slot + 1] - HIGHEST_BILLOW
      if (billow <= 0) continue
      const eased = untangled * smooth(billow, 0, HIGHEST_BILLOW)
      for (let axis = slot; axis < slot + 3; axis++) spots[axis] += (goals[axis] - spots[axis]) * eased
    }
    const rate = 1 / seconds
    for (let slot = free * 3; slot < spots.length; slot++) speeds[slot] = clamp((spots[slot] - before[slot]) * rate, -quickest, quickest)
  }

  private stayOutside(seat: Seat | null) {
    if (seat) this.findSeated(seat)
    for (let limb = 0; limb < this.limbs.length; limb++) this.leaveLimb(limb, seat !== null)
    const { spots, isSeated } = this
    const lowest = this.floor + 0.02
    const cushion = seat ? seat.level + 0.006 : 0
    for (let index = PINNED_ROWS * SKIRT_COLUMNS; index < COUNT; index++) {
      const slot = index * 3 + 1
      if (seat && isSeated[index] === 1 && spots[slot] < cushion) spots[slot] = cushion
      if (spots[slot] < lowest) spots[slot] = lowest
    }
  }

  private findSeated({ x, z, heading, depth }: Seat) {
    const { spots, isSeated } = this
    const sine = Math.sin(heading)
    const cosine = Math.cos(heading)
    for (let index = PINNED_ROWS * SKIRT_COLUMNS; index < COUNT; index++) isSeated[index] = (spots[index * 3] - x) * sine + (spots[index * 3 + 2] - z) * cosine < depth ? 1 : 0
  }

  private leaveLimb(limb: number, hasSeat: boolean) {
    const { spots, limbSpots, touching, isSeated } = this
    const { fromRadius, toRadius } = this.limbs[limb]
    const start = limb * 6
    const fromX = limbSpots[start]
    const fromY = limbSpots[start + 1]
    const fromZ = limbSpots[start + 2]
    const alongX = limbSpots[start + 3] - fromX
    const alongY = limbSpots[start + 4] - fromY
    const alongZ = limbSpots[start + 5] - fromZ
    const perLength = 1 / (alongX * alongX + alongY * alongY + alongZ * alongZ)
    for (let index = PINNED_ROWS * SKIRT_COLUMNS; index < COUNT; index++) {
      const slot = index * 3
      const offsetX = spots[slot] - fromX
      const offsetY = spots[slot + 1] - fromY
      const offsetZ = spots[slot + 2] - fromZ
      const reached = (offsetX * alongX + offsetY * alongY + offsetZ * alongZ) * perLength
      const share = reached < 0 ? 0 : reached > 1 ? 1 : reached
      const gapX = offsetX - alongX * share
      const gapY = offsetY - alongY * share
      const gapZ = offsetZ - alongZ * share
      const radius = fromRadius + (toRadius - fromRadius) * share
      const square = gapX * gapX + gapY * gapY + gapZ * gapZ
      if (square >= radius * radius) continue
      if (hasSeat && gapY < 0 && isSeated[index] === 1) continue
      touching[index] = 1
      const push = radius / Math.sqrt(square + 0.0000001) - 1
      spots[slot] += gapX * push
      spots[slot + 1] += gapY * push
      spots[slot + 2] += gapZ * push
    }
  }
}
