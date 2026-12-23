import type { Triple } from './figureMesh'
import type { JointFrames, LimbShape } from './jointFrames'
import { bendLimb, createBasis, limbEnd, setYaw, turnBasis } from './jointFrames'
import { JOINT, jointPivots } from './physique'
import type { Physique } from './physique'
import { approachShare, ease, insideShare, isBetweenSides, keepBetweenSides, keepOffTreads, slopeShare, treadLevel, treadMiddle, treadsClimbed, uphillShare } from './treads'
import type { Flight } from './treads'

export const POSE = {
  hipHeight: 0,
  hipPitch: 1,
  hipYaw: 2,
  hipRoll: 3,
  lean: 4,
  twist: 5,
  sway: 6,
  headYaw: 7,
  headPitch: 8,
  headRoll: 9,
  leftSwing: 10,
  leftSpread: 11,
  leftElbow: 12,
  leftHold: 13,
  leftHandX: 14,
  leftHandY: 15,
  leftHandZ: 16,
  rightSwing: 17,
  rightSpread: 18,
  rightElbow: 19,
  rightHold: 20,
  rightHandX: 21,
  rightHandY: 22,
  rightHandZ: 23,
  sideShift: 24,
} as const

const POSE_SIZE = 25
const ARM_SLOTS = 7
const FULL_TURN = Math.PI * 2
const SOLE_MIDDLE = 0.051
const DESCENDING_OVERHANG = 0.02
const UNLOADED_SLACK = 0.4
const LATEST_LIFT = 0.86
const HIP_STIFFNESS = 30
const QUICKEST_RISE = 0.035
const STEEPEST_GLIDE = 1.2
const DEEPEST_DIP = 0.2
const EASY_BEND = 0.09
const POINTED_TOES = 0.7
const PUSHING_TOES = 0.5
const SOFT_KNEE = 0.992
const REACHING_KNEE = 0.994
const BALL_REACH = 0.12
const LATE_DROP = 0.02
const HELD_BACK = 0.02
const FOOT_ROOM = 0.06
const EARLIEST_LIFT = 0.35
const TURNING_REACH = 0.03
const LATEST_CORRECTION = 0.95
const NOTICED_STEP = 0.06
const REACHABLE_TREADS = 0.85
const MISPLACED_TREADS = 0.95

export type Side = 'left' | 'right'
export type Ground = (x: number, z: number) => number

interface HandSpot {
  x: number
  y: number
  z: number
}

interface Foot {
  x: number
  y: number
  z: number
  pitch: number
  yaw: number
  isSwinging: boolean
  isStriding: boolean
  progress: number
  liftedAt: number
  load: number
  strain: number
  flight?: Flight
  step: number
  standsOn: number
  landsAt: number
  fromX: number
  fromY: number
  fromZ: number
}

const createFoot = (): Foot => ({
  x: 0,
  y: 0,
  z: 0,
  pitch: 0,
  yaw: 0,
  isSwinging: false,
  isStriding: false,
  progress: 0,
  liftedAt: 0,
  load: 1,
  strain: 0,
  flight: undefined,
  step: 0,
  standsOn: 0,
  landsAt: 0,
  fromX: 0,
  fromY: 0,
  fromZ: 0,
})
const createHandSpot = (): HandSpot => ({ x: 0, y: 0, z: 0 })
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const mix = (from: number, to: number, share: number) => from + (to - from) * share
const softMinimum = (first: number, second: number, softness: number) => {
  const closeness = Math.max(0, softness - Math.abs(first - second)) / softness
  return Math.min(first, second) - closeness * closeness * softness * 0.25
}

const loadDuring = (progress: number) => clamp(1 - ease(progress / 0.3) + ease((progress - 0.62) / 0.38), 0, 1)

function liftFoot(foot: Foot) {
  foot.isSwinging = true
  foot.fromX = foot.x
  foot.fromY = foot.y
  foot.fromZ = foot.z
}

export function turnTowards(from: number, to: number, share: number) {
  let difference = (to - from) % FULL_TURN
  if (difference > Math.PI) difference -= FULL_TURN
  if (difference < -Math.PI) difference += FULL_TURN
  return from + difference * share
}

const pelvis = createBasis()
const chest = createBasis()
const head = createBasis()
const footBasis = createBasis()
const canopyBasis = createBasis()
const landing = createHandSpot()

export class Figure {
  readonly row: number
  readonly physique: Physique
  readonly pivots: Triple[]
  readonly aim = new Float32Array(POSE_SIZE)
  readonly shown = new Float32Array(POSE_SIZE)
  readonly hands: [HandSpot, HandSpot] = [createHandSpot(), createHandSpot()]
  readonly feet: [Foot, Foot] = [createFoot(), createFoot()]
  private readonly arms: readonly LimbShape[]
  private readonly legs: readonly LimbShape[]

  x = 0
  y = 0
  z = 0
  heading = 0
  presence = 0
  isWanted = false
  hasUmbrella = false
  umbrella = 0
  footing: 'walking' | 'standing' | 'seated' | 'choreographed' = 'standing'
  seatedReach = 0.36
  footLift = 0
  kickReach = 0
  flight?: Flight
  slope = 0
  dip = 0
  isCrossingRoad = false
  poseRate = 8
  stagger = 0
  stanceWidth: number
  ground: Ground = () => this.y
  phase = 0
  speed = 0
  directionX = 0
  directionZ = 1
  private lastX = 0
  private lastY = 0
  private lastZ = 0
  private travelled = 0
  private strain = 0
  private isPlaced = false
  private gait = 0
  private bodyLevel = 0
  private hipLevel = 0
  private hipVelocity = 0
  private stairShare = 0
  private incline = 0

  constructor(row: number, physique: Physique) {
    this.row = row
    this.physique = physique
    this.pivots = jointPivots(physique)
    this.stanceWidth = physique.hipSpread * 1.05
    const { pivots } = this
    const arm = (upperJoint: number, lowerJoint: number): LimbShape => ({
      upperJoint,
      lowerJoint,
      upperPivot: pivots[upperJoint],
      lowerPivot: pivots[lowerJoint],
      upperLength: physique.upperArm,
      lowerLength: physique.reach,
      hingeSign: 1,
    })
    const leg = (upperJoint: number, lowerJoint: number): LimbShape => ({
      upperJoint,
      lowerJoint,
      upperPivot: pivots[upperJoint],
      lowerPivot: pivots[lowerJoint],
      upperLength: physique.hip - physique.knee,
      lowerLength: physique.knee - physique.ankle,
      hingeSign: -1,
    })
    this.arms = [arm(JOINT.leftUpperArm, JOINT.leftForearm), arm(JOINT.rightUpperArm, JOINT.rightForearm)]
    this.legs = [leg(JOINT.leftThigh, JOINT.leftShin), leg(JOINT.rightThigh, JOINT.rightShin)]
    this.relax()
    this.shown.set(this.aim)
  }

  relax() {
    const { aim, physique } = this
    aim.fill(0)
    aim[POSE.hipHeight] = physique.hip * 0.992
    aim[POSE.lean] = physique.stoop
    aim[POSE.headPitch] = -physique.stoop * 0.8
    for (const start of [POSE.leftSwing, POSE.rightSwing]) {
      aim[start] = 0.04
      aim[start + 1] = 0.09
      aim[start + 2] = 0.22
    }
  }

  setArm(side: Side, swing: number, spread: number, elbow: number) {
    const start = side === 'left' ? POSE.leftSwing : POSE.rightSwing
    this.aim[start] = swing
    this.aim[start + 1] = spread
    this.aim[start + 2] = elbow
    this.aim[start + 3] = 0
  }

  holdHand(side: Side, x: number, y: number, z: number, share = 1) {
    const start = side === 'left' ? POSE.leftSwing : POSE.rightSwing
    this.aim[start + 3] = share
    this.aim[start + 4] = x
    this.aim[start + 5] = y
    this.aim[start + 6] = z
    if (this.shown[start + 3] < 0.02) {
      const hand = this.hands[side === 'left' ? 0 : 1]
      const cosine = Math.cos(this.heading)
      const sine = Math.sin(this.heading)
      const offsetX = hand.x - this.x
      const offsetZ = hand.z - this.z
      this.shown[start + 4] = offsetX * cosine - offsetZ * sine
      this.shown[start + 5] = hand.y - this.y + this.dip
      this.shown[start + 6] = offsetX * sine + offsetZ * cosine
    }
  }

  holdHandAt(side: Side, worldX: number, worldY: number, worldZ: number, share = 1) {
    const cosine = Math.cos(this.heading)
    const sine = Math.sin(this.heading)
    const offsetX = worldX - this.x
    const offsetZ = worldZ - this.z
    this.holdHand(side, offsetX * cosine - offsetZ * sine, worldY - this.y + this.dip, offsetX * sine + offsetZ * cosine, share)
  }

  placeAt(x: number, y: number, z: number, heading: number) {
    this.x = x
    this.y = y
    this.z = z
    this.heading = heading
    this.isPlaced = false
  }

  private settleAtOnce() {
    this.lastX = this.x
    this.lastY = this.y
    this.lastZ = this.z
    this.speed = 0
    this.directionX = Math.sin(this.heading)
    this.directionZ = Math.cos(this.heading)
    this.stairShare = this.wantedStairShare()
    this.dip = 0
    this.hipVelocity = 0
    this.bodyLevel = this.y
    this.hipLevel = this.y + this.aim[POSE.hipHeight]
    this.shown.set(this.aim)
    this.feet.forEach((foot, index) => {
      this.findStance(index, 0)
      foot.x = landing.x
      foot.y = landing.y
      foot.z = landing.z
      foot.yaw = this.heading
      foot.pitch = 0
      foot.isSwinging = false
      foot.isStriding = false
      foot.flight = undefined
      foot.load = 1
    })
    this.isPlaced = true
  }

  update(frames: JointFrames, frameTime: number) {
    const wanted = this.isWanted ? 1 : 0
    if (this.presence !== wanted) {
      const step = frameTime * 1.7
      this.presence = clamp(this.presence + (wanted > this.presence ? step : -step), 0, 1)
      if (this.presence === 0) frames.hide(this.row)
    }
    if (this.presence === 0) {
      this.isPlaced = false
      return
    }
    if (!this.isPlaced) this.settleAtOnce()
    this.measureSpeed(frameTime)
    const share = 1 - Math.exp(-this.poseRate * frameTime)
    for (let slot = 0; slot < POSE_SIZE; slot++) this.shown[slot] += (this.aim[slot] - this.shown[slot]) * share

    if (this.footing === 'walking' && this.speed > 0.1) this.stride(frameTime)
    else if (this.footing === 'seated') this.restFeet()
    else if (this.footing !== 'choreographed') this.shuffle(frameTime)
    this.pose(frames, frameTime)
  }

  private measureSpeed(frameTime: number) {
    const movedX = this.x - this.lastX
    const movedZ = this.z - this.lastZ
    this.lastX = this.x
    this.lastZ = this.z
    const travelled = Math.hypot(movedX, movedZ)
    this.travelled = travelled
    const measured = travelled / Math.max(frameTime, 0.001)
    this.speed += (measured - this.speed) * (1 - Math.exp(-14 * frameTime))
    if (travelled > 0.0008) {
      const share = 1 - Math.exp(-travelled / TURNING_REACH)
      const directionX = mix(this.directionX, movedX / travelled, share)
      const directionZ = mix(this.directionZ, movedZ / travelled, share)
      const length = Math.hypot(directionX, directionZ) || 1
      this.directionX = directionX / length
      this.directionZ = directionZ / length
    }
    this.stairShare += (this.wantedStairShare() - this.stairShare) * (1 - Math.exp(-5 * frameTime))
    const isStriding = this.footing === 'walking' && this.speed > 0.1
    if (isStriding && this.gait < 0.02) this.phase = this.dutyShare() - 0.02
    this.gait += ((isStriding ? 1 : 0) - this.gait) * (1 - Math.exp(-6 * frameTime))
    if (isStriding) this.phase = (this.phase + (travelled / this.strideLength()) * this.paceToTreads() * this.hurry()) % 1
  }

  private hurry() {
    return 1 + clamp((this.strain / this.physique.scale) * 8, 0, 1)
  }

  private wantedStairShare() {
    return this.flight ? approachShare(this.flight, this.x, this.z, this.directionX, this.directionZ) : 0
  }

  private dutyShare() {
    const level = clamp(0.66 - this.speed * 0.045, 0.36, 0.64)
    return this.flight ? mix(level, this.stairDuty(this.flight), this.stairShare) : level
  }

  private stairDuty({ run }: Flight) {
    const runShare = run / (this.physique.hip - this.physique.ankle)
    return mix(clamp(0.66 - runShare * 0.32, 0.42, 0.56), clamp(0.7 - runShare * 0.5, 0.36, 0.56), this.descending)
  }

  private strideLength() {
    const legShare = this.physique.hip / 0.9
    const level = (0.62 + this.speed * 0.52) * legShare
    return this.flight ? mix(level, this.flight.run * 2, this.stairShare) : level
  }

  private get descending() {
    return clamp(0.5 - this.incline * 0.5, 0, 1)
  }

  private reachAhead(cycle: number) {
    const heldBack = this.flight ? HELD_BACK * 0.5 * Math.max(0, -this.incline) : 0
    return (1 - cycle + this.dutyShare() * 0.5 + heldBack) * this.strideLength()
  }

  private paceToTreads() {
    const { flight, stairShare } = this
    if (!flight || stairShare < 0.05) return 1
    const climbing = uphillShare(flight, this.directionX, this.directionZ)
    return 1 + clamp(this.treadMiss(flight, climbing) * 1.4, -0.35, 0.35) * stairShare * Math.abs(climbing)
  }

  private treadMiss(flight: Flight, climbing: number) {
    const facing = Math.sign(climbing)
    const [left, right] = this.feet
    const isLeftAhead = right.flight !== flight || (left.flight === flight && left.step * facing > right.step * facing)
    const foot = isLeftAhead ? left : right
    const cycle = isLeftAhead ? this.phase : (this.phase + 0.5) % 1
    const landsAt = treadsClimbed(flight, this.x, this.z) * facing + this.reachAhead(cycle) / flight.run
    if (foot.flight !== flight) return landsAt - Math.floor(landsAt) - 0.5
    return landsAt - (foot.step - 0.5) * facing - (foot.isStriding ? 0 : 2)
  }

  private chooseTread(foot: Foot, otherFoot: Foot, cycle: number) {
    const { flight } = this
    const isOwnTread = flight !== undefined && foot.flight === flight
    foot.flight = undefined
    if (!flight) return
    const climbing = uphillShare(flight, this.directionX, this.directionZ)
    const landsAt = treadsClimbed(flight, this.x, this.z) + (climbing * this.reachAhead(cycle)) / flight.run
    const isAligned = Math.abs(climbing) > 0.6
    let step = Math.floor(landsAt) + 1
    if (isAligned) {
      const facing = Math.sign(climbing)
      const otherStep = clamp(Math.floor(treadsClimbed(flight, otherFoot.x, otherFoot.z)) + 1, 0, flight.stepCount + 1)
      const ownStep = isOwnTread ? foot.step : otherStep
      const nextStep = facing > 0 ? Math.max(otherStep, ownStep) + 1 : Math.min(otherStep, ownStep) - 1
      const isNextInReach = Math.abs(landsAt - nextStep + 0.5) < REACHABLE_TREADS
      const isOnNextTread = nextStep >= 1 && nextStep <= flight.stepCount
      const isBeforeFlight = (facing > 0 && step < 1) || (facing < 0 && step > flight.stepCount)
      if (isOnNextTread && isNextInReach && !isBeforeFlight) step = nextStep
    }
    const margin = isAligned && this.stairShare > 0.5 ? 1 : 0
    if (step < 1 - margin || step > flight.stepCount + margin) return
    const ahead = this.reachAhead(cycle)
    if (!isBetweenSides(flight, this.x + this.directionX * ahead, this.z + this.directionZ * ahead, FOOT_ROOM)) return
    foot.flight = flight
    foot.step = step
  }

  private isMisplaced(foot: Foot, cycle: number) {
    const { flight } = this
    if (!flight) return foot.flight !== undefined
    const ahead = this.reachAhead(cycle)
    const landsAt = treadsClimbed(flight, this.x + this.directionX * ahead, this.z + this.directionZ * ahead)
    if (!foot.flight) {
      const isOnTreads = landsAt > 0.5 && landsAt < flight.stepCount - 0.5
      return isOnTreads && isBetweenSides(flight, this.x + this.directionX * ahead, this.z + this.directionZ * ahead, FOOT_ROOM)
    }
    if (flight !== foot.flight) return true
    return Math.abs(landsAt - foot.step + 0.5) > MISPLACED_TREADS
  }

  private standOnTread(flight: Flight, step: number, overhang: number) {
    const facing = uphillShare(flight, Math.sin(this.heading), Math.cos(this.heading))
    const along = treadMiddle(flight, step) - flight.uphill * facing * (SOLE_MIDDLE - overhang) * this.physique.scale
    if (flight.axis === 'x') landing.x = along
    else landing.z = along
    keepBetweenSides(flight, landing, FOOT_ROOM, 1)
    const isOnFlight = step >= 1 && step <= flight.stepCount
    landing.y = isOnFlight ? treadLevel(flight, step) : this.ground(landing.x, landing.z)
  }

  private findLanding(foot: Foot, outward: number, cycle: number) {
    const ahead = this.reachAhead(cycle)
    landing.x = this.x + this.directionX * ahead + this.directionZ * outward
    landing.z = this.z + this.directionZ * ahead - this.directionX * outward
    if (foot.flight) this.standOnTread(foot.flight, foot.step, uphillShare(foot.flight, this.directionX, this.directionZ) < 0 ? DESCENDING_OVERHANG : 0)
    else {
      if (this.flight) keepOffTreads(this.flight, landing)
      landing.y = this.ground(landing.x, landing.z)
    }
  }

  private findStance(index: number, forward: number) {
    const outward = index === 0 ? this.stanceWidth : -this.stanceWidth
    const cosine = Math.cos(this.heading)
    const sine = Math.sin(this.heading)
    landing.x = this.x + cosine * outward + sine * forward
    landing.z = this.z - sine * outward + cosine * forward
    const { flight } = this
    const step = flight && isBetweenSides(flight, landing.x, landing.z, 0) ? Math.floor(treadsClimbed(flight, landing.x, landing.z)) + 1 : 0
    if (flight && step >= 1 && step <= flight.stepCount) {
      this.standOnTread(flight, step, 0)
      return step
    }
    landing.y = this.ground(landing.x, landing.z)
    return 0
  }

  private stride(frameTime: number) {
    const duty = this.dutyShare()
    const width = this.stanceWidth * 0.72
    const climbing = Math.max(0, this.incline)
    const descending = Math.max(0, -this.incline)
    const landingPitch = -0.26 * (1 - climbing) * (1 - descending) + POINTED_TOES * descending
    const pushingPitch = 0.62 - 0.12 * climbing - 0.24 * descending
    const pitchShare = 1 - Math.exp(-30 * frameTime)
    for (let index = 0; index < 2; index++) {
      const foot = this.feet[index]
      const cycle = (this.phase + index * 0.5) % 1
      const outward = index === 0 ? width : -width
      foot.yaw = turnTowards(foot.yaw, this.heading, 1 - Math.exp(-(foot.isSwinging ? 14 : 2) * frameTime))
      const isLiftedEarly = foot.isStriding && foot.liftedAt < duty && cycle >= foot.liftedAt
      const isLeftBehind = !foot.isSwinging && foot.strain > 0 && cycle > duty * EARLIEST_LIFT && !this.feet[1 - index].isSwinging
      if (cycle < duty && !isLiftedEarly && !isLeftBehind) {
        if (foot.isStriding) {
          this.findLanding(foot, outward, 1)
          this.swing(foot, 1)
        } else if (foot.isSwinging) this.finishShuffle(index, frameTime)
        if (foot.isStriding) foot.isSwinging = false
        foot.isStriding = false
        const stance = cycle / duty
        const wantedPitch = landingPitch * (1 - ease(stance / (0.16 + 0.24 * descending))) + pushingPitch * ease((stance - 0.66) / 0.34)
        foot.pitch += (wantedPitch - foot.pitch) * pitchShare
        continue
      }
      if (!foot.isStriding) {
        if (cycle > LATEST_LIFT) {
          if (foot.isSwinging) this.finishShuffle(index, frameTime)
          continue
        }
        liftFoot(foot)
        foot.isStriding = true
        foot.liftedAt = cycle
        this.chooseTread(foot, this.feet[1 - index], cycle)
      } else if (cycle < LATEST_LIFT && this.isMisplaced(foot, cycle)) {
        liftFoot(foot)
        foot.liftedAt = cycle
        this.chooseTread(foot, this.feet[1 - index], cycle)
      }
      this.findLanding(foot, outward, cycle)
      if (foot.liftedAt < cycle && cycle < LATEST_CORRECTION && Math.abs(landing.y - foot.landsAt) > NOTICED_STEP) {
        liftFoot(foot)
        foot.liftedAt = cycle
      }
      foot.landsAt = landing.y
      const progress = (cycle - foot.liftedAt) / (1 - foot.liftedAt)
      this.swing(foot, progress)
      const wantedPitch = mix(pushingPitch, landingPitch, ease(progress * 1.15)) + (descending * 0.12 - climbing * 0.2) * Math.sin(progress * Math.PI)
      foot.pitch += (wantedPitch - foot.pitch) * pitchShare
    }
  }

  private swing(foot: Foot, progress: number) {
    const { scale } = this.physique
    const climb = landing.y - foot.fromY
    let travel = ease(progress * 0.94 + 0.06)
    let rise = climb > 0.03 ? ease(progress / 0.62) : ease((progress - 0.34) / 0.66)
    let lift = (0.055 + this.speed * 0.032) * scale
    if (foot.flight && climb > 0.03) {
      travel = ease((progress - 0.1) / 0.9)
      rise = ease(progress / 0.6)
      lift = 0.045 * scale
    } else if (foot.flight && climb < -0.03) {
      travel = ease(progress ** 0.6)
      rise = ease(Math.max(0, (progress - 0.1) / 0.9) ** 1.15)
      lift = 0.012 * scale
    }
    foot.x = mix(foot.fromX, landing.x, travel)
    foot.z = mix(foot.fromZ, landing.z, travel)
    foot.y = mix(foot.fromY, landing.y, rise) + Math.sin(progress * Math.PI) * lift
    foot.load = loadDuring(progress)
  }

  private strayOf(index: 0 | 1) {
    const foot = this.feet[index]
    this.findStance(index, index === 0 ? this.stagger : -this.stagger)
    const turned = Math.abs(turnTowards(foot.yaw, this.heading, 1) - foot.yaw)
    return Math.hypot(foot.x - landing.x, foot.z - landing.z) + Math.max(0, turned - 0.35) * 0.4
  }

  private shuffle(frameTime: number) {
    for (const foot of this.feet) {
      if (!foot.isStriding) continue
      foot.isStriding = false
      foot.progress = 0
      liftFoot(foot)
    }
    if (!this.feet[0].isSwinging && !this.feet[1].isSwinging) {
      const leftStray = this.strayOf(0)
      const rightStray = this.strayOf(1)
      if (Math.max(leftStray, rightStray) > 0.1 * this.physique.scale) {
        const foot = this.feet[leftStray > rightStray ? 0 : 1]
        foot.progress = 0
        liftFoot(foot)
      }
    }
    for (let index = 0; index < 2; index++) {
      const foot = this.feet[index]
      foot.pitch *= Math.exp(-14 * frameTime)
      if (!foot.isSwinging) continue
      foot.yaw = turnTowards(foot.yaw, this.heading, 1 - Math.exp(-14 * frameTime))
      this.finishShuffle(index, frameTime)
    }
  }

  private finishShuffle(index: number, frameTime: number) {
    const foot = this.feet[index]
    const duration = this.poseRate > 10 ? 0.2 : 0.34
    const standsOn = this.findStance(index, index === 0 ? this.stagger : -this.stagger)
    if (foot.progress > 0 && standsOn !== foot.standsOn) {
      liftFoot(foot)
      foot.progress = 0
    }
    foot.standsOn = standsOn
    foot.progress = Math.min(1, foot.progress + frameTime / duration)
    const travel = ease(foot.progress)
    foot.x = mix(foot.fromX, landing.x, travel)
    foot.z = mix(foot.fromZ, landing.z, travel)
    foot.y = mix(foot.fromY, landing.y, travel) + Math.sin(foot.progress * Math.PI) * 0.05 * this.physique.scale
    foot.load = loadDuring(foot.progress)
    if (foot.progress < 1) return
    foot.isSwinging = false
    foot.progress = 0
  }

  private restFeet() {
    const cosine = Math.cos(this.heading)
    const sine = Math.sin(this.heading)
    for (let index = 0; index < 2; index++) {
      const foot = this.feet[index]
      const outward = index === 0 ? this.stanceWidth : -this.stanceWidth
      const forward = this.seatedReach + (index === 0 ? this.stagger : -this.stagger)
      foot.x = this.x + cosine * outward + sine * forward
      foot.z = this.z - sine * outward + cosine * forward
      foot.y = this.y + this.footLift
      foot.yaw = this.heading
      foot.pitch = 0
      foot.isSwinging = false
    }
  }

  private settleHips(level: number, frameTime: number) {
    if (this.footing === 'choreographed' || this.footing === 'seated') {
      this.hipVelocity = 0
      this.hipLevel += (level - this.hipLevel) * (1 - Math.exp(-20 * frameTime))
      return
    }
    const offset = this.hipLevel - level
    const push = (this.hipVelocity + HIP_STIFFNESS * offset) * frameTime
    const decay = Math.exp(-HIP_STIFFNESS * frameTime)
    this.hipVelocity = (this.hipVelocity - HIP_STIFFNESS * push) * decay
    this.hipLevel = level + (offset + push) * decay
  }

  private glideAlongStairs(frameTime: number) {
    const { flight } = this
    const steepest = this.travelled * STEEPEST_GLIDE
    const risen = clamp(this.y - this.lastY, -steepest, steepest)
    this.lastY = this.y
    const wantedSlope = flight && this.footing !== 'seated' ? slopeShare(flight, this.x, this.z) * Math.max(this.stairShare, insideShare(flight, this.x, this.z)) : 0
    this.slope = wantedSlope
    const wantedIncline = flight ? wantedSlope * uphillShare(flight, this.directionX, this.directionZ) : 0
    this.incline += (wantedIncline - this.incline) * (1 - Math.exp(-6 * frameTime))
    const wantedDip = flight && wantedSlope > 0 ? wantedSlope * this.stairDip(flight) : 0
    const dipped = (wantedDip - this.dip) * (1 - Math.exp(-40 * frameTime))
    this.dip += dipped
    this.bodyLevel += risen * wantedSlope
    this.hipLevel += risen * wantedSlope - dipped
  }

  private stairDip(flight: Flight) {
    const { hip, ankle, scale } = this.physique
    const { rise, run } = flight
    const legLength = hip - ankle
    const duty = this.stairDuty(flight)
    const standing = this.aim[POSE.hipHeight] - ankle
    const { descending } = this
    const furthest = duty + HELD_BACK * descending
    const reach = furthest * run
    const toeLift = Math.sin(mix(PUSHING_TOES, POINTED_TOES, descending)) * BALL_REACH * scale
    const stretched = furthest * rise + standing - toeLift - Math.sqrt((legLength * REACHING_KNEE) ** 2 - reach * reach)
    const upright = (furthest - 0.5) * rise + standing - legLength * SOFT_KNEE
    return mix(upright, stretched, 0.5 + 0.5 * Math.cos((this.phase - descending * LATE_DROP) * FULL_TURN * 2))
  }

  private pose(frames: JointFrames, frameTime: number) {
    const { shown, physique, pivots, feet, gait, phase } = this
    const { scale } = physique
    const beat = phase * FULL_TURN
    const swingReach = gait * clamp(this.speed * 0.36, 0, 0.75)
    const legBeat = Math.cos(beat)

    this.glideAlongStairs(frameTime)
    const { incline } = this
    const wantedLevel = this.footing === 'seated' || this.footing === 'choreographed' ? this.y : (feet[0].y + feet[1].y) / 2
    const settledLevel = this.footing === 'seated' ? this.y : mix(Math.min(wantedLevel, this.y + 0.3), this.y, this.slope)
    this.bodyLevel += (settledLevel - this.bodyLevel) * (1 - Math.exp(-9 * frameTime))

    const shift = shown[POSE.sideShift] + gait * Math.sin(beat) * 0.018 * scale
    const cosine = Math.cos(this.heading)
    const sine = Math.sin(this.heading)
    const bodyX = this.x + cosine * shift
    const bodyZ = this.z - sine * shift

    turnFrom(pelvis, this.heading + shown[POSE.hipYaw] - legBeat * gait * 0.11, shown[POSE.hipPitch], shown[POSE.hipRoll] - Math.sin(beat) * gait * 0.045 + legBeat * incline * (incline < 0 ? 0.1 : 0.05))

    const easyLevel = this.bodyLevel + shown[POSE.hipHeight] - this.dip
    let hipLevel = easyLevel
    let strain = 0
    if (this.footing !== 'seated') {
      const legLength = (physique.hip - physique.ankle) * 0.997
      for (let index = 0; index < 2; index++) {
        const foot = feet[index]
        const outward = index === 0 ? physique.hipSpread : -physique.hipSpread
        const apart = Math.hypot(foot.x - bodyX - cosine * outward, foot.z - bodyZ + sine * outward)
        const raised = foot.pitch > 0 ? Math.sin(foot.pitch) * 0.12 * scale : 0
        const tilt = this.footing === 'choreographed' ? 0 : pelvis[1] * outward
        const highest = foot.y + physique.ankle + raised + Math.sqrt(Math.max(0.05, legLength * legLength - apart * apart)) - tilt
        if (this.footing !== 'choreographed') hipLevel = softMinimum(hipLevel, highest + (1 - foot.load) * UNLOADED_SLACK, 0.0001 + 0.03 * gait * scale)
        else if (!foot.isSwinging) hipLevel = Math.min(hipLevel, highest)
        foot.strain = foot.isSwinging ? 0 : Math.max(0, easyLevel - highest - EASY_BEND * scale)
        strain = Math.max(strain, foot.strain)
      }
      if (this.footing !== 'choreographed') hipLevel = Math.max(hipLevel, easyLevel - DEEPEST_DIP * scale)
    }
    this.strain = strain
    this.settleHips(Math.min(hipLevel, this.hipLevel + QUICKEST_RISE * scale), frameTime)
    const hipY = this.hipLevel

    this.beginFrames(frames)
    frames.write(JOINT.hips, pelvis, bodyX, hipY, bodyZ, pivots[JOINT.hips])

    const waistRise = physique.waist - physique.hip
    const waistX = bodyX + pelvis[3] * waistRise
    const waistY = hipY + pelvis[4] * waistRise
    const waistZ = bodyZ + pelvis[5] * waistRise
    const runLean = gait * clamp((this.speed - 0.8) * 0.07, 0, 0.24)
    const stairLean = incline > 0 ? incline * 0.11 : incline * 0.04
    const stairGaze = incline > 0 ? incline * -0.05 : incline * -0.2
    turnBasis(chest, pelvis, shown[POSE.twist] + legBeat * swingReach * 0.42, shown[POSE.lean] + runLean + stairLean, shown[POSE.sway] + Math.sin(beat) * gait * 0.035 - legBeat * incline * (incline < 0 ? 0.08 : 0.04))
    frames.write(JOINT.chest, chest, waistX, waistY, waistZ, pivots[JOINT.chest])

    const neckRise = physique.neck - physique.waist
    const neckX = waistX + chest[3] * neckRise
    const neckY = waistY + chest[4] * neckRise
    const neckZ = waistZ + chest[5] * neckRise
    turnBasis(head, chest, shown[POSE.headYaw] - legBeat * swingReach * 0.24, shown[POSE.headPitch] - runLean * 0.8 + stairGaze, shown[POSE.headRoll])
    frames.write(JOINT.head, head, neckX, neckY, neckZ, pivots[JOINT.head])

    const shoulderRise = physique.shoulder - physique.waist
    for (let index = 0; index < 2; index++) {
      const sign = index === 0 ? 1 : -1
      const start = POSE.leftSwing + index * ARM_SLOTS
      const outward = sign * physique.shoulderSpread
      const shoulderX = waistX + chest[0] * outward + chest[3] * shoulderRise
      const shoulderY = waistY + chest[1] * outward + chest[4] * shoulderRise
      const shoulderZ = waistZ + chest[2] * outward + chest[5] * shoulderRise
      const hold = clamp(shown[start + 3], 0, 1)
      const swing = shown[start] - legBeat * sign * swingReach
      const spread = shown[start + 1]
      const elbow = Math.max(0.12, shown[start + 2] + swingReach * 0.45 + Math.max(0, swing) * 0.35)
      const upperDown = -Math.cos(swing) * Math.cos(spread)
      const upperAside = Math.sin(spread) * sign
      const upperAhead = Math.sin(swing) * Math.cos(spread)
      const lowerDown = -Math.cos(swing + elbow) * Math.cos(spread)
      const lowerAside = Math.sin(spread) * sign * Math.max(0, Math.cos(elbow)) - sign * Math.sin(elbow) * 0.16
      const lowerAhead = Math.sin(swing + elbow) * Math.cos(spread)
      const localX = upperAside * physique.upperArm + lowerAside * physique.reach
      const localY = upperDown * physique.upperArm + lowerDown * physique.reach
      const localZ = upperAhead * physique.upperArm + lowerAhead * physique.reach
      const poleX = upperAside * (1 - hold) + sign * 0.5 * hold
      const poleY = upperDown * (1 - hold) - 0.65 * hold
      const poleZ = upperAhead * (1 - hold) - 0.55 * hold
      let handX = shoulderX + chest[0] * localX + chest[3] * localY + chest[6] * localZ
      let handY = shoulderY + chest[1] * localX + chest[4] * localY + chest[7] * localZ
      let handZ = shoulderZ + chest[2] * localX + chest[5] * localY + chest[8] * localZ
      if (hold > 0.001) {
        const holdX = shown[start + 4]
        const holdZ = shown[start + 6]
        handX += (this.x + cosine * holdX + sine * holdZ - handX) * hold
        handY += (this.bodyLevel - this.dip + shown[start + 5] - handY) * hold
        handZ += (this.z - sine * holdX + cosine * holdZ - handZ) * hold
      }
      bendLimb(
        frames,
        this.arms[index],
        shoulderX,
        shoulderY,
        shoulderZ,
        handX,
        handY,
        handZ,
        chest[0] * poleX + chest[3] * poleY + chest[6] * poleZ,
        chest[1] * poleX + chest[4] * poleY + chest[7] * poleZ,
        chest[2] * poleX + chest[5] * poleY + chest[8] * poleZ
      )
      this.hands[index].x = limbEnd.x
      this.hands[index].y = limbEnd.y
      this.hands[index].z = limbEnd.z
    }

    for (let index = 0; index < 2; index++) {
      const foot = feet[index]
      const outward = index === 0 ? physique.hipSpread : -physique.hipSpread
      const heelShift = foot.pitch > 0 ? (1 - Math.cos(foot.pitch)) * 0.12 * scale : 0
      const heelRise = foot.pitch > 0 ? Math.sin(foot.pitch) * 0.12 * scale : Math.sin(-foot.pitch) * 0.06 * scale
      const footSine = Math.sin(foot.yaw)
      const footCosine = Math.cos(foot.yaw)
      const kneeOut = outward * 0.7
      const kick = index === 1 ? this.kickReach : 0
      bendLimb(
        frames,
        this.legs[index],
        bodyX + pelvis[0] * outward,
        hipY + pelvis[1] * outward,
        bodyZ + pelvis[2] * outward,
        foot.x + footSine * (heelShift + kick * 0.42),
        foot.y + physique.ankle + heelRise + kick * 0.2,
        foot.z + footCosine * (heelShift + kick * 0.42),
        sine + cosine * kneeOut,
        0.15,
        cosine - sine * kneeOut
      )
      turnFrom(footBasis, foot.yaw, foot.pitch, 0)
      const joint = index === 0 ? JOINT.leftFoot : JOINT.rightFoot
      frames.write(joint, footBasis, limbEnd.x, limbEnd.y, limbEnd.z, pivots[joint])
    }
    if (this.hasUmbrella) this.poseUmbrella(frames, frameTime)
  }

  beginFrames(frames: JointFrames) {
    frames.begin(this.row, this.x, this.bodyLevel, this.z, ease(this.presence))
  }

  private poseUmbrella(frames: JointFrames, frameTime: number) {
    const start = POSE.rightSwing
    const wanted = this.shown[start + 3] > 0.6 && this.isUmbrellaUp ? 1 : 0
    this.umbrella += (wanted - this.umbrella) * (1 - Math.exp(-5 * frameTime))
    if (this.umbrella < 0.01) this.umbrella = wanted > 0 ? 0.01 : 0
    setYaw(canopyBasis, this.heading)
    const open = this.umbrella
    const hand = this.hands[1]
    frames.write(JOINT.canopy, canopyBasis, hand.x, hand.y, hand.z, ORIGIN, open * open, Math.min(1, open * 1.6), open * open)
  }

  isUmbrellaUp = false

  raiseUmbrella() {
    const { scale, shoulderSpread } = this.physique
    this.isUmbrellaUp = true
    this.holdHand('right', -shoulderSpread * 0.72, 1.16 * scale, 0.24 * scale)
  }

  lowerUmbrella() {
    this.isUmbrellaUp = false
  }
}

const ORIGIN: Triple = [0, 0, 0]
const WORLD = createBasis()

export function turnFrom(target: Float64Array, yaw: number, pitch: number, roll: number) {
  turnBasis(target, WORLD, yaw, pitch, roll)
}
