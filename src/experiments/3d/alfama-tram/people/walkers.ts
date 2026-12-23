import type { Act, Actor, Mood } from './casting'
import { isRainy, shouldAppear } from './casting'
import { POSE, turnFrom, turnTowards } from './figure'
import { lookAtPhone, rest, talk } from './gestures'
import { createBasis } from './jointFrames'
import type { JointFrames } from './jointFrames'
import { LANE_WIDTH, groundOn, isDistrictEdge, keepOffRails, samplePath } from './network'
import type { Door, Path, PathSpot } from './network'
import { keepAimClear, stepOutOf } from './obstacles'
import type { Obstacle } from './obstacles'
import { JOINT } from './physique'
import { BODY_ROOM, canCrossInOneHold, canStepOff, isCrossingRoute, keepFromWater, keepOffRoad, kerbLine, kerbSide } from './roadSafety'
import type { Beast } from './quadruped'
import { CANE_LENGTH, WHEELCHAIR } from './sketchProps'
import { approachShare, ease, flightNear, glideLevel, insideShare, isBesideStairs, keepBesideFlights, keepBetweenSides, keepOutOfFlights } from './treads'
import type { Triple } from './figureMesh'
import { groundHeight } from '../terrain'
import { randomBetween } from '../random'
import type { RandomSource } from '../random'

export type Bond = 'alone' | 'handInHand' | 'sideBySide'
export type Aid = 'cane' | 'wheelchair'

export interface PartyPlan {
  members: Actor[]
  bond: Bond
  pace: number
  path: Path
  distance: number
  isHomebody: boolean
  aid?: Aid
  dog?: Beast
  keenness?: number
}

const LOOK_AHEAD = 0.85
const FARTHEST_LOOK_AHEAD = 4
const PATIENCE_SECONDS = 4
const SIDE_GAP = 0.3
const BODY_BREADTH = 0.22
const WAITING_PLACES = [0.2, 0.62, 1].flatMap(laneShare => [0, 0.65].map(standBack => ({ laneShare, standBack })))
const BRISKEST_PACE = 1.7
const BRISKEST_CADENCE = 2.15
const FARTHEST_STAIR_STRAY = 1
const STAIR_WATCH_REACH = 4
const STAIR_WATCH_SECONDS = 0.5
const QUICKEST_TURN = 3.4
const QUICKEST_PAIR_TURN = 1.7
const DOG_ROOM = 0.4
const PASSING_REACH = 1.6
const ORIGIN: Triple = [0, 0, 0]
const ahead: PathSpot = { x: 0, y: 0, z: 0, directionX: 1, directionZ: 0 }
const here: PathSpot = { x: 0, y: 0, z: 0, directionX: 1, directionZ: 0 }
const heldBasis = createBasis()

export class Party implements Act {
  readonly plan: PartyPlan
  private readonly random: RandomSource
  private readonly obstacles: Obstacle[]
  private readonly parties: Party[]
  private path: Path
  private distance: number
  private direction: 1 | -1
  private laneShare: number
  private usedDoor?: Door
  private pauseLeft = 0
  private untilPause: number
  private pauseTurn = 0
  private isWaiting = false
  private hasPhoneOut = false
  private pace = 0
  private isLeaving = false
  private isPlaced = false
  private turnLeft = 0
  private isNearStairs = false
  private stairWatch = 0
  private routeX = 1
  private routeZ = 0
  private dodge = 0
  private lookAhead = LOOK_AHEAD
  private blockedFor = 0
  private wheelTurn = 0
  private standBack = 0
  private isCrossingRoad = false
  private startedFrom: 1 | -1 = -1
  x = 0
  y = 0
  z = 0
  heading = 0
  isPresent = false

  constructor(plan: PartyPlan, random: RandomSource, obstacles: Obstacle[], parties: Party[]) {
    this.plan = plan
    this.random = random
    this.obstacles = obstacles
    this.parties = parties
    this.path = plan.path
    this.distance = plan.distance
    this.direction = random() < 0.5 ? 1 : -1
    this.laneShare = randomBetween(random, 0.35, 1)
    this.untilPause = randomBetween(random, 6, 40)
    const ground = (x: number, z: number) => this.groundAround(x, z)
    for (const { figure } of plan.members) figure.ground = ground
    if (plan.dog) plan.dog.ground = (x, z) => this.groundUnderDog(x, z, plan.dog?.y ?? this.y)
  }

  private get lead() {
    return this.plan.members[0]
  }

  private laneOffset() {
    const { members, bond } = this.plan
    const width = LANE_WIDTH[this.path.route.kind]
    const share = members.length > 1 && bond !== 'alone' ? 0.45 : 1
    return -this.direction * width * this.laneShare * share
  }

  private aimAlong(distance: number, spot: PathSpot) {
    samplePath(this.path, distance, spot)
    const { x: routeX, z: routeZ } = spot
    const offset = this.laneOffset() + this.dodge
    spot.x += spot.directionZ * offset
    spot.z -= spot.directionX * offset
    keepAimClear(this.obstacles, spot, spot.y, this.bodyBreadth, routeX, routeZ)
    if (this.isNearStairs && this.path.route.kind !== 'stairs') keepBesideFlights(spot, routeX, routeZ, this.bodyBreadth, PASSING_REACH)
    keepOffRails(spot, spot.y)
    keepFromWater(spot, spot.y, this.kerbRoom)
    if (!isCrossingRoute(this.path.route)) keepOffRoad(spot, spot.y, this.kerbRoom)
  }

  private get bodyBreadth() {
    return BODY_BREADTH + (this.plan.members.length > 1 ? SIDE_GAP : 0)
  }

  private get kerbRoom() {
    return BODY_ROOM + (this.plan.members.length > 1 ? SIDE_GAP : 0)
  }

  private get crossingPace() {
    return Math.min(BRISKEST_PACE, this.plan.pace * 1.35)
  }

  private place() {
    if (isCrossingRoute(this.path.route)) {
      this.path = this.plan.path
      this.distance = this.random() * this.path.length
    }
    this.isCrossingRoad = false
    this.aimAlong(this.distance, here)
    this.x = here.x
    this.y = here.y
    this.z = here.z
    this.heading = Math.atan2(here.directionX * this.direction, here.directionZ * this.direction)
    this.pace = this.plan.pace * 0.6
    this.pauseLeft = 0
    this.isPlaced = true
    this.stairWatch = 0
    const { members, dog } = this.plan
    members.forEach(({ figure }, index) => {
      const offset = this.memberOffset(index)
      figure.placeAt(this.x + Math.cos(this.heading) * offset, this.y, this.z - Math.sin(this.heading) * offset, this.heading)
    })
    if (dog) {
      dog.x = this.x + Math.sin(this.heading) * 0.9
      dog.z = this.z + Math.cos(this.heading) * 0.9
      dog.y = this.y
      dog.heading = this.heading
    }
  }

  private memberOffset(index: number) {
    const { members, bond } = this.plan
    if (members.length === 1) return 0
    const gap = bond === 'handInHand' ? SIDE_GAP * 0.92 : SIDE_GAP * 1.08
    return index === 0 ? gap : -gap
  }

  private takeDoor(door: Door) {
    this.usedDoor = door
    this.path = door.path
    this.distance = door.arrivesAt
    const isAtStart = door.arrivesAt < 0.6
    const isAtEnd = door.arrivesAt > door.path.length - 0.6
    if (!door.path.route.isLoop && isAtStart) this.direction = 1
    else if (!door.path.route.isLoop && isAtEnd) this.direction = -1
    else this.direction = this.random() < 0.5 ? 1 : -1
    this.laneShare = randomBetween(this.random, 0.35, 1)
    if (isCrossingRoute(door.path.route)) this.chooseWaitingPlace()
  }

  private chooseWaitingPlace() {
    const isTaken = ({ laneShare, standBack }: (typeof WAITING_PLACES)[number]) =>
      this.parties.some(other => other !== this && other.path === this.path && other.direction === this.direction && other.laneShare === laneShare && other.standBack === standBack)
    const { laneShare, standBack } = WAITING_PLACES.find(place => !isTaken(place)) ?? WAITING_PLACES[0]
    this.laneShare = laneShare
    this.standBack = standBack
  }

  private watchRoad() {
    if (this.isCrossingRoad) {
      const farSide = this.startedFrom === 1 ? -1 : 1
      if ((this.z - kerbLine(farSide, this.kerbRoom)) * farSide > -0.06) this.isCrossingRoad = false
      return false
    }
    if (!isCrossingRoute(this.path.route)) return false
    const side = kerbSide(this.z)
    const travelsZ = Math.sign(here.directionZ * this.direction)
    if (travelsZ === side) return false
    const kerbGap = (this.z - kerbLine(side)) * side
    if (kerbGap > this.standBack + 0.12) return false
    if (!canStepOff(this.crossingPace, Math.max(0, kerbGap))) return true
    this.isCrossingRoad = true
    this.startedFrom = side
    return false
  }

  private lineUpAtKerb(frameTime: number) {
    const side = kerbSide(this.z)
    this.aimAlong(this.distance, ahead)
    const share = 1 - Math.exp(-1.4 * frameTime)
    this.x += (ahead.x - this.x) * share
    this.z += (kerbLine(side) + side * this.standBack - this.z) * share
    this.heading = turnTowards(this.heading, side < 0 ? 0 : Math.PI, 1 - Math.exp(-4 * frameTime))
  }

  private canUse(door: Door) {
    if (isCrossingRoute(door.path.route) && !canCrossInOneHold(this.crossingPace)) return false
    return this.plan.aid !== 'wheelchair' || door.path.route.kind !== 'stairs'
  }

  private crossJunctions(before: number) {
    const { path, distance, direction, plan } = this
    const isAtEnd = !path.route.isLoop && (direction === 1 ? distance > path.length - 0.35 : distance < 0.35)
    if (!plan.isHomebody || isAtEnd) {
      for (const door of path.doors) {
        const isCrossed = (before - door.at) * (distance - door.at) <= 0 && before !== distance
        if (!isCrossed || !this.canUse(door)) continue
        if (this.usedDoor && this.usedDoor.path === path && Math.abs(this.usedDoor.arrivesAt - door.at) < 0.8) continue
        const appeal = isCrossingRoute(door.path.route) ? 0.85 : door.path.route.kind === 'square' ? 0.75 : door.path.route.kind === 'stairs' ? 0.3 : 0.4
        if (this.random() < appeal) return this.takeDoor(door)
      }
    }
    if (path.route.isLoop) return
    if (!isAtEnd) return
    if (isDistrictEdge(path, distance) && !plan.isHomebody) {
      this.isLeaving = true
      return
    }
    const exits = path.doors.filter(door => Math.abs(door.at - distance) < 1 && this.canUse(door))
    if (exits.length > 0 && !plan.isHomebody) this.takeDoor(exits[Math.floor(this.random() * exits.length)])
    else {
      this.direction = direction === 1 ? -1 : 1
      this.usedDoor = undefined
    }
  }

  private groundAround(x: number, z: number) {
    const furtherAlong = (x - this.x) * this.routeX + (z - this.z) * this.routeZ
    return groundOn(this.path, this.distance + furtherAlong, x, z)
  }

  private groundUnderDog(x: number, z: number, dogLevel: number) {
    const alongPath = this.groundAround(x, z)
    const ground = groundHeight(x, z)
    return Math.abs(ground - dogLevel) < Math.abs(alongPath - dogLevel) ? ground : alongPath
  }

  private levelAt(x: number, z: number) {
    const ground = this.groundAround(x, z)
    return this.isNearStairs ? glideLevel(x, z, ground) : ground
  }

  private watchForStairs(frameTime: number) {
    this.stairWatch -= frameTime
    if (this.stairWatch > 0) return
    this.stairWatch = STAIR_WATCH_SECONDS
    this.isNearStairs = isBesideStairs(this.x, this.z, STAIR_WATCH_REACH)
  }

  private isStrayedFromStairs() {
    if (this.path.route.kind !== 'stairs') return false
    return Math.abs((this.x - here.x) * here.directionZ - (this.z - here.z) * here.directionX) > FARTHEST_STAIR_STRAY
  }

  private noticeBlockage(progress: number, travel: number, frameTime: number) {
    const isBlocked = travel > 0 && progress < travel * 0.4
    this.blockedFor = Math.max(0, this.blockedFor + (isBlocked ? frameTime : -frameTime * 2))
    const wantedLookAhead = isBlocked && this.path.route.kind !== 'stairs' ? FARTHEST_LOOK_AHEAD : LOOK_AHEAD
    this.lookAhead += (wantedLookAhead - this.lookAhead) * (1 - Math.exp(-(isBlocked ? 1.2 : 0.8) * frameTime))
    if (this.blockedFor < PATIENCE_SECONDS || this.isCrossingRoad) return
    this.blockedFor = 0
    this.lookAhead = LOOK_AHEAD
    this.direction = this.direction === 1 ? -1 : 1
    this.usedDoor = undefined
  }

  private steer(mood: Mood) {
    const { frameTime } = mood
    const { dog, aid, pace: ownPace } = this.plan
    this.watchForStairs(frameTime)
    const flight = this.isNearStairs ? flightNear(this.x, this.y, this.z) : undefined
    const stairShare = flight ? approachShare(flight, this.x, this.z, Math.sin(this.heading), Math.cos(this.heading)) : 0
    const isClimbing = stairShare > 0
    const stairPace = flight ? Math.min(ownPace * 0.8, flight.run * Math.min(BRISKEST_CADENCE, ownPace * 1.8)) : ownPace
    let wantedPace = (ownPace + (stairPace - ownPace) * stairShare) * (isRainy(mood) ? 1.14 : 1)
    samplePath(this.path, this.distance, here)
    this.routeX = here.directionX
    this.routeZ = here.directionZ
    this.isWaiting = this.watchRoad()
    if (this.isWaiting) {
      wantedPace = 0
      this.lineUpAtKerb(frameTime)
    } else if (this.isCrossingRoad) {
      wantedPace = this.crossingPace
      this.pauseLeft = 0
    } else if (this.pauseLeft > 0) {
      this.pauseLeft -= frameTime
      wantedPace = 0
    } else {
      this.untilPause -= frameTime
      if (this.untilPause < 0 && !isClimbing && !isCrossingRoute(this.path.route)) {
        this.pauseLeft = randomBetween(this.random, 2.5, 7)
        this.pauseTurn = randomBetween(this.random, -1.3, 1.3)
        this.hasPhoneOut = this.random() < 0.35
        this.untilPause = randomBetween(this.random, 14, 55)
      }
    }

    const forwardX = Math.sin(this.heading)
    const forwardZ = Math.cos(this.heading)
    const breadth = (this.plan.members.length > 1 ? 0.55 : 0.28) + (dog || aid ? 0.1 : 0)
    let push = 0
    const consider = (x: number, y: number, z: number, reach: number, slows: boolean) => {
      if (Math.abs(y - this.y) > 1) return
      const offsetX = x - this.x
      const offsetZ = z - this.z
      const inFront = offsetX * forwardX + offsetZ * forwardZ
      if (inFront < -reach || inFront > 2.6 + reach) return
      const toLeft = offsetX * forwardZ - offsetZ * forwardX
      const room = reach + breadth
      const overlap = room - Math.abs(toLeft)
      if (overlap <= 0) return
      const urgency = 1 - Math.max(0, inFront - reach) / 2.6
      push += (toLeft > 0 ? -1 : 1) * overlap * urgency
      if (slows && !this.isCrossingRoad && inFront > 0 && inFront < 1 + reach && overlap > room * 0.45) wantedPace = Math.min(wantedPace, this.plan.pace * 0.35)
    }
    for (const { x, y, z, reach } of this.obstacles) consider(x, y, z, reach, false)
    for (const other of this.parties) {
      if (other === this || !other.isPresent) continue
      const isSameWay = Math.cos(other.heading - this.heading) > 0.5
      if (isSameWay && other.pace > this.pace + 0.05) continue
      consider(other.x, other.y, other.z, other.plan.members.length > 1 ? 0.55 : 0.26, isSameWay)
    }
    const isNarrow = this.path.route.kind === 'pavement' || this.path.route.kind === 'stairs'
    const freedom = isNarrow ? 0.45 : 1.8
    const wantedDodge = Math.min(freedom, Math.max(-freedom, push * this.direction * (isNarrow ? 0.7 : 1.5)))
    this.dodge += (wantedDodge - this.dodge) * (1 - Math.exp(-2.6 * frameTime))

    if (!this.isCrossingRoad) wantedPace *= 1 - 0.55 * ease((Math.abs(this.turnLeft) - 0.35) / 1.2)
    this.pace += (wantedPace - this.pace) * (1 - Math.exp(-3.4 * frameTime))
    if (this.pace < 0.03 && wantedPace === 0) {
      this.pace = 0
      return
    }
    const isStrayed = this.isStrayedFromStairs()
    this.aimAlong(this.distance + (isStrayed ? 0 : this.direction * this.lookAhead), ahead)
    const wantedHeading = Math.atan2(ahead.x - this.x, ahead.z - this.z)
    this.turnLeft = turnTowards(this.heading, wantedHeading, 1) - this.heading
    const quickestTurn = (this.plan.members.length > 1 ? QUICKEST_PAIR_TURN : QUICKEST_TURN) * frameTime
    const turn = this.turnLeft * (1 - Math.exp(-(aid === 'wheelchair' ? 2.6 : 4.2) * frameTime))
    this.heading += Math.min(quickestTurn, Math.max(-quickestTurn, turn))
    const travel = this.pace * frameTime
    const { x: beforeX, z: beforeZ } = this
    this.x += Math.sin(this.heading) * travel
    this.z += Math.cos(this.heading) * travel
    if (this.isNearStairs) keepBesideFlights(this, beforeX, beforeZ, this.bodyBreadth)
    if (this.isNearStairs && this.path.route.kind !== 'stairs') keepOutOfFlights(this, beforeX, beforeZ)
    stepOutOf(this.obstacles, this, this.y, this.bodyBreadth)
    keepFromWater(this, this.y, this.kerbRoom)
    if (!this.isCrossingRoad) keepOffRoad(this, this.y, isCrossingRoute(this.path.route) ? BODY_ROOM : this.kerbRoom)
    if (flight && this.path.route.kind === 'stairs') keepBetweenSides(flight, this, this.kerbRoom, stairShare * (1 - Math.exp(-5 * frameTime)))
    const before = this.distance
    samplePath(this.path, before, here)
    const progress = (this.x - here.x) * here.directionX + (this.z - here.z) * here.directionZ
    const limited = isStrayed ? 0 : Math.min(0.25, Math.max(-0.25, progress))
    this.distance = this.path.route.isLoop
      ? (before + limited + this.path.length) % this.path.length
      : Math.min(this.path.length, Math.max(0, before + limited))
    this.y = this.levelAt(this.x, this.z)
    this.noticeBlockage(limited * this.direction, travel, frameTime)
    this.crossJunctions(before)
  }

  update(mood: Mood) {
    const { members, dog, keenness = 1 } = this.plan
    const isWanted = shouldAppear(this.lead, mood, keenness * (isRainy(mood) ? 0.85 : 1)) && !this.isLeaving
    if (isWanted && !this.isPlaced) this.place()
    this.isPresent = isWanted
    if (this.isPlaced) this.steer(mood)
    let visibleShare = 0
    const isPausing = (this.pauseLeft > 0 || this.isWaiting) && this.pace < 0.25
    members.forEach((actor, index) => {
      const { figure } = actor
      figure.isWanted = isWanted
      visibleShare = Math.max(visibleShare, figure.presence)
      const offset = this.memberOffset(index)
      figure.heading = turnTowards(figure.heading, this.heading + (isPausing && !this.isWaiting ? this.pauseTurn * (index === 0 ? 1 : 0.6) : 0), 1 - Math.exp(-(isPausing ? 2.4 : 12) * mood.frameTime))
      figure.x = this.x + Math.cos(this.heading) * offset
      figure.z = this.z - Math.sin(this.heading) * offset
      figure.y = this.levelAt(figure.x, figure.z)
      figure.flight = this.isNearStairs && this.plan.aid !== 'wheelchair' ? flightNear(figure.x, figure.y, figure.z) : undefined
      figure.isCrossingRoad = this.isCrossingRoad
      figure.footing = this.pace > 0 ? 'walking' : 'standing'
      this.carry(actor, index, mood, isPausing)
    })
    if (this.plan.bond === 'handInHand' && members.length > 1 && !isRainy(mood)) this.joinHands()
    if (this.plan.aid === 'wheelchair') this.wheel(mood)
    if (dog) this.walkDog(dog, mood, isWanted)
    if (!isWanted && visibleShare === 0 && this.isPlaced) {
      this.isPlaced = false
      if (this.isLeaving) this.returnElsewhere()
    }
  }

  private returnElsewhere() {
    this.isLeaving = false
    this.usedDoor = undefined
    if (this.random() < 0.5) this.direction = this.direction === 1 ? -1 : 1
    else {
      this.path = this.plan.path
      this.direction = this.random() < 0.5 ? 1 : -1
    }
    this.distance = this.direction === 1 ? 0.4 : this.path.length - 0.4
    if (this.path.route.isLoop) this.distance = this.random() * this.path.length
  }

  private carry(actor: Actor, index: number, mood: Mood, isPausing: boolean) {
    const { figure, seed, look } = actor
    const { scale, shoulderSpread } = figure.physique
    const isTalking = this.plan.bond === 'sideBySide'
    if (isPausing) {
      rest(figure, mood.elapsed, seed)
      if (this.hasPhoneOut && index === 0 && !look.held) lookAtPhone(figure)
      else figure.aim[POSE.headYaw] = Math.sin(mood.elapsed * 0.7 + seed) * 0.8
    } else {
      figure.relax()
      figure.poseRate = 7
      figure.aim[POSE.headYaw] = Math.sin(mood.elapsed * 0.45 + seed) * 0.28
    }
    if (isTalking) {
      const partner = index === 0 ? -1 : 1
      const isSpeaker = Math.floor(mood.elapsed / 4 + this.lead.seed) % 2 === index
      figure.aim[POSE.headYaw] = partner * (0.5 + Math.sin(mood.elapsed * 0.6 + seed) * 0.3)
      if (isSpeaker) talk(figure, mood.elapsed, seed)
    }
    if (look.held === 'iceCream') figure.holdHand('right', -shoulderSpread * 0.7, 1.12 * scale, 0.27 * scale)
    if (look.held === 'flowers') figure.holdHand('right', -shoulderSpread * 0.5, 1.02 * scale, 0.24 * scale)
    if (look.held === 'phone') lookAtPhone(figure)
    if (this.plan.aid === 'cane') {
      figure.poseRate += figure.slope * 9
      const plantedRise = (figure.feet[0].y - figure.y + figure.dip) * figure.slope
      figure.holdHand('right', -shoulderSpread - 0.1 * scale, 0.84 * scale + plantedRise, (0.12 + Math.cos(figure.phase * Math.PI * 2) * 0.1 * Math.min(1, figure.speed)) * scale)
    }
    if (this.plan.dog && index === 0) figure.holdHand('left', shoulderSpread + 0.08 * scale, 0.9 * scale, 0.2 * scale)
    if (isRainy(mood) && figure.hasUmbrella && this.plan.aid !== 'cane') figure.raiseUmbrella()
    else figure.lowerUmbrella()
  }

  private joinHands() {
    const [first, second] = this.plan.members
    const height = Math.min(first.figure.physique.shoulder, second.figure.physique.shoulder)
    const taller = Math.max(first.figure.physique.shoulder, second.figure.physique.shoulder)
    const y = Math.max(height * 0.62, taller * 0.56)
    const swing = Math.sin(first.figure.phase * Math.PI * 2) * 0.09 * Math.min(1, first.figure.speed)
    const middleX = (first.figure.x + second.figure.x) / 2 + Math.sin(this.heading) * (0.05 + swing)
    const middleZ = (first.figure.z + second.figure.z) / 2 + Math.cos(this.heading) * (0.05 + swing)
    const middleY = (first.figure.y + second.figure.y) / 2 + Math.min(y, height * 0.95)
    first.figure.holdHandAt('right', middleX, middleY, middleZ)
    second.figure.holdHandAt('left', middleX, middleY, middleZ)
  }

  private wheel(mood: Mood) {
    const { figure } = this.lead
    figure.footing = 'seated'
    figure.seatedReach = 0.4
    figure.footLift = 0.1
    figure.aim[POSE.hipHeight] = WHEELCHAIR.seat + 0.03
    this.wheelTurn += (this.pace * mood.frameTime) / WHEELCHAIR.wheelRadius
    const push = (mood.elapsed * 0.75) % 1
    const effort = Math.min(1, this.pace)
    const forward = push < 0.45 ? push / 0.45 : 1 - (push - 0.45) / 0.55
    figure.aim[POSE.lean] = 0.08 + forward * 0.12 * effort
    const lift = push < 0.45 ? 0 : Math.sin(((push - 0.45) / 0.55) * Math.PI) * 0.07 * effort
    const reach = -0.12 + forward * 0.3 * effort
    figure.poseRate = 14
    figure.holdHand('left', WHEELCHAIR.wheelSpread + 0.03, 0.64 + lift - Math.abs(reach) * 0.2, reach)
    figure.holdHand('right', -WHEELCHAIR.wheelSpread - 0.03, 0.64 + lift - Math.abs(reach) * 0.2, reach)
  }

  private walkDog(dog: Beast, mood: Mood, isWanted: boolean) {
    dog.isWanted = isWanted
    dog.isCrossingRoad = this.isCrossingRoad
    const sniff = Math.sin(mood.elapsed * 0.37 + this.lead.seed)
    const sideways = 0.45 + sniff * 0.16
    const forward = 0.85 + Math.sin(mood.elapsed * 0.53 + this.lead.seed) * 0.35
    const targetX = this.x + Math.cos(this.heading) * sideways + Math.sin(this.heading) * forward
    const targetZ = this.z - Math.sin(this.heading) * sideways + Math.cos(this.heading) * forward
    const gapX = targetX - dog.x
    const gapZ = targetZ - dog.z
    const gap = Math.hypot(gapX, gapZ)
    if (gap > 0.06) {
      const travel = Math.min(gap, Math.min(3, gap * 2.4) * mood.frameTime)
      dog.x += (gapX / gap) * travel
      dog.z += (gapZ / gap) * travel
      if (gap > 0.16) dog.headTowards(Math.atan2(gapX, gapZ), 1 - Math.exp(-6 * mood.frameTime))
    }
    const flight = this.isNearStairs ? flightNear(dog.x, dog.y, dog.z) : undefined
    if (flight) keepBetweenSides(flight, dog, DOG_ROOM, insideShare(flight, dog.x, dog.z) * (1 - Math.exp(-12 * mood.frameTime)))
    stepOutOf(this.obstacles, dog, dog.y, 0.2)
    keepFromWater(dog, dog.y)
    dog.y = this.levelAt(dog.x, dog.z)
    const isSniffing = sniff > 0.72
    dog.aim.headPitch = isSniffing ? 1 : 0.05
    dog.aim.tailLift = 0.7
    dog.aim.tailCurl = 0.5
    dog.wag = 0.6
    dog.aim.rump = this.pauseLeft > 2 ? 0.42 : 1
    dog.aim.hindReach = this.pauseLeft > 2 ? 0.35 : 0
  }

  finish(frames: JointFrames) {
    const { aid, dog, members } = this.plan
    const { figure } = members[0]
    if (figure.presence === 0) return
    if (dog) dog.tetherTo(frames, figure.hands[0].x, figure.hands[0].y, figure.hands[0].z)
    figure.beginFrames(frames)
    if (aid === 'cane') {
      const hand = figure.hands[1]
      const { scale } = figure.physique
      const { slope } = figure
      const [plantedFoot] = figure.feet
      const stepBeat = figure.phase * Math.PI * 2
      const swing = Math.cos(stepBeat) * 0.24 * Math.min(1, figure.speed)
      const lift = figure.speed > 0.1 ? Math.max(0, -Math.sin(stepBeat)) * 0.05 : 0
      const ahead = (plantedFoot.x - hand.x) * Math.sin(figure.heading) + (plantedFoot.z - hand.z) * Math.cos(figure.heading)
      const drop = hand.y - plantedFoot.y
      const tilt = swing + (Math.atan2(ahead, drop) - swing) * slope
      const stretch = 1 + (Math.hypot(ahead, drop) / (CANE_LENGTH * scale) - 1) * slope
      turnFrom(heldBasis, figure.heading, -tilt, 0)
      frames.write(JOINT.held, heldBasis, hand.x, hand.y + lift * (1 - slope), hand.z, ORIGIN, scale, scale * stretch, scale)
    }
    if (aid === 'wheelchair') {
      const sine = Math.sin(figure.heading)
      const cosine = Math.cos(figure.heading)
      turnFrom(heldBasis, figure.heading, 0, 0)
      frames.write(JOINT.held, heldBasis, figure.x, figure.y, figure.z, ORIGIN)
      turnFrom(heldBasis, figure.heading, this.wheelTurn, 0)
      const { wheelDepth, wheelRadius } = WHEELCHAIR
      frames.write(JOINT.spare, heldBasis, figure.x + sine * wheelDepth, figure.y + wheelRadius, figure.z + cosine * wheelDepth, ORIGIN)
    }
  }
}
