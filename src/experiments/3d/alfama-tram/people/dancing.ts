import type { Spot } from '../neighbourhood'
import type { Act, Actor, Casting, Mood } from './casting'
import { isRainy, shouldAppear } from './casting'
import { DanceScore, LANE, createFootPhase, createSample, smoothly } from './danceScore'
import type { DanceManner } from './danceScore'
import { POSE, turnFrom } from './figure'
import type { Side } from './figure'
import { createBasis, turnBasis } from './jointFrames'

const SECONDS_PER_BEAT = 2 / 3
const PAINT_LEVEL = 0.03
const BALL_AHEAD = 0.12
const BALL_PAST_BODY = 0.085
const ANKLE_RISE = 0.085
const NARROWEST_STANCE = 0.115
const CROSSED_TOE_ROOM = 0.08
const SHOULDER_DELAY = 0.2
const WEIGHT_DELAY = 0.45
const DIRECT_POSE_RATE = 1000

type CoupleManner = DanceManner & { startBeat: number; handLevel: number }

const COUPLES: readonly CoupleManner[] = [
  {
    passages: ['turning', 'turning', 'swaying', 'drifting', 'turning', 'underArm', 'returning', 'swaying', 'turning', 'drifting', 'openOut', 'turning', 'swaying', 'drifting'],
    energy: 1,
    isTurningLeft: false,
    orbit: 1.11,
    drift: 0,
    startBeat: 4.1,
    handLevel: 0.98,
  },
  {
    passages: ['drifting', 'swaying', 'turning', 'turning', 'openOut', 'turning', 'swaying', 'drifting', 'turning', 'underArm', 'swaying', 'returning', 'turning', 'drifting'],
    energy: 0.78,
    isTurningLeft: true,
    orbit: 1.13,
    drift: 1.7,
    startBeat: 7,
    handLevel: 0.92,
  },
  {
    passages: ['swaying', 'turning', 'drifting', 'turning', 'returning', 'swaying', 'underArm', 'turning', 'turning', 'swaying', 'drifting', 'openOut', 'drifting', 'turning'],
    energy: 1.02,
    isTurningLeft: false,
    orbit: 1.09,
    drift: 3.4,
    startBeat: 0.93,
    handLevel: 1.02,
  },
  {
    passages: ['turning', 'drifting', 'underArm', 'turning', 'swaying', 'returning', 'turning', 'openOut', 'swaying', 'turning', 'drifting', 'turning', 'swaying', 'drifting'],
    energy: 0.88,
    isTurningLeft: false,
    orbit: 1.12,
    drift: 5.1,
    startBeat: 9.95,
    handLevel: 0.95,
  },
]

interface Point {
  x: number
  y: number
  z: number
}

export type DancePartner = Pick<Actor, 'figure' | 'physique'>

interface Dancer {
  actor: DancePartner
  role: 1 | -1
  widths: readonly [Float64Array, Float64Array]
  chest: ReturnType<typeof createBasis>
  waist: Point
  leftShoulder: Point
  rightShoulder: Point
}

interface Floor {
  x: number
  y: number
  z: number
  startAngle: number
  closeness: number
}

const createPoint = (): Point => ({ x: 0, y: 0, z: 0 })
const present = createSample()
const delayed = createSample()
const settled = createSample()
const placed = createSample()
const aimed = createSample()
const phase = createFootPhase()
const pelvis = createBasis()
const joined = createPoint()
const grip = createPoint()
const place = { x: 0, z: 0, heading: 0 }

const createDancer = (actor: DancePartner, role: 1 | -1, score: DanceScore): Dancer => ({
  actor,
  role,
  widths: [widthsOf(score, 0), widthsOf(score, 1)],
  chest: createBasis(),
  waist: createPoint(),
  leftShoulder: createPoint(),
  rightShoulder: createPoint(),
})

const widthsOf = (score: DanceScore, track: 0 | 1) => Float64Array.from(score.tracks[track].footfalls, ({ width }) => width)

const mix = (from: number, to: number, share: number) => from + (to - from) * share

function smoothSmaller(first: number, second: number, blend: number) {
  const share = Math.min(1, Math.max(0, 0.5 + (second - first) / (2 * blend)))
  return mix(second, first, share) - blend * share * (1 - share)
}

const headingFor = (sample: Float64Array, role: 1 | -1) =>
  sample[LANE.spin] + (role === 1 ? sample[LANE.leaderTurn] : Math.PI + sample[LANE.followerTurn])

function locate(floor: Floor, sample: Float64Array, role: 1 | -1) {
  const angle = floor.startAngle + sample[LANE.progress]
  const spin = sample[LANE.spin]
  const along = sample[LANE.surge] - role * (floor.closeness + sample[LANE.gap]) * 0.5
  const aside = role * 0.055
  place.x = floor.x + Math.sin(angle) * sample[LANE.radius] + Math.sin(spin) * along + Math.cos(spin) * aside
  place.z = floor.z + Math.cos(angle) * sample[LANE.radius] + Math.cos(spin) * along - Math.sin(spin) * aside
  place.heading = headingFor(sample, role)
}

function tieCycleEnds(widths: Float64Array) {
  const final = widths.length - 3
  widths[0] = widths[final]
  widths[final + 1] = widths[1]
  widths[final + 2] = widths[2]
}

function spreadSteps(floor: Floor, score: DanceScore, { actor, role, widths }: Dancer) {
  const [outer, inner] = score.tracks
  const { scale } = actor.physique
  const last = outer.footfalls.length - 1
  for (let attempt = 0; attempt < 12; attempt++) {
    for (let index = 0; index < last; index++) {
      for (let other = 0; other < inner.footfalls.length - 1; other++) {
        if (!outer.sharesFloor(index, inner, other)) continue
        score.read(outer.plants[index], placed)
        score.read(inner.plants[other], aimed)
        locate(floor, aimed, role)
        const { x, z, heading } = place
        locate(floor, placed, role)
        const middle = (heading + place.heading) / 2
        const tilt = Math.cos((heading - place.heading) / 2)
        const apart = ((place.x - x) * Math.cos(middle) - (place.z - z) * Math.sin(middle)) * role
        const missing = NARROWEST_STANCE + Math.abs(Math.sin(heading - place.heading)) * CROSSED_TOE_ROOM - apart / scale - (widths[0][index] - widths[1][other]) * tilt
        if (missing <= 0) continue
        widths[0][index] += (missing / tilt) * 0.5
        widths[1][other] -= (missing / tilt) * 0.5
      }
    }
    widths.forEach(tieCycleEnds)
  }
}

function placeFeet(floor: Floor, score: DanceScore, beat: number, { actor, role, widths }: Dancer, energy: number) {
  const { figure } = actor
  const { scale } = figure.physique
  for (const track of [0, 1] as const) {
    score.readFoot(track, beat, phase)
    score.read(phase.placeBeat, placed)
    score.read(phase.aimBeat, aimed)
    locate(floor, placed, role)
    const foot = figure.feet[role === 1 ? track : 1 - track]
    const turnOut = (track === 0 ? 0.13 : -0.13) * role
    const across = mix(widths[track][phase.footfall], widths[track][phase.footfall + 1], phase.travel) * role * scale
    const ballX = place.x + Math.cos(place.heading) * across + Math.sin(place.heading) * BALL_PAST_BODY * scale
    const ballZ = place.z - Math.sin(place.heading) * across + Math.cos(place.heading) * BALL_PAST_BODY * scale
    const swing = phase.swing
    const pushOff = smoothly(1 - phase.untilLift / 0.75) * (1 - smoothly(swing / 0.7))
    const reachOut = smoothly((swing - 0.45) / 0.55) * (1 - smoothly(phase.sinceLanding / 0.35))
    const risen = swing > 0 ? 0 : smoothly(phase.sinceLanding / 0.6) * smoothly(phase.untilLift / 0.3)
    const height = swing * swing * (1 - swing) * (1 - swing) * 16
    foot.yaw = headingFor(aimed, role) + turnOut
    foot.pitch = phase.heel + pushOff * 0.48 - reachOut * 0.12 + risen * Math.max(0, present[LANE.rise]) * 0.3 * (1 - Math.min(1, phase.heel * 4))
    const behindBall = (BALL_AHEAD - Math.sin(foot.pitch) * ANKLE_RISE) * scale
    foot.x = ballX - Math.sin(foot.yaw) * behindBall
    foot.z = ballZ - Math.cos(foot.yaw) * behindBall
    foot.y = figure.y + height * (0.035 + energy * 0.02) * scale
    foot.isSwinging = swing > 0
  }
}

function reachableHipLevel({ figure }: DancePartner, wanted: number) {
  const { physique, feet } = figure
  const legLength = (physique.hip - physique.ankle) * 0.975
  let level = wanted
  for (let index = 0; index < 2; index++) {
    const foot = feet[index]
    const outward = index === 0 ? physique.hipSpread : -physique.hipSpread
    const apart = Math.hypot(foot.x - figure.x - Math.cos(figure.heading) * outward, foot.z - figure.z + Math.sin(figure.heading) * outward)
    const heelRise = foot.pitch > 0 ? Math.sin(foot.pitch) * BALL_AHEAD * physique.scale : 0
    const highest = foot.y - figure.y + physique.ankle + heelRise + Math.sqrt(Math.max(0.05, legLength * legLength - apart * apart))
    level = smoothSmaller(level, highest, 0.045)
  }
  return level
}

function carryBody(floor: Floor, dancer: Dancer, partner: Dancer) {
  const { actor, role, chest, waist, leftShoulder, rightShoulder } = dancer
  const { figure } = actor
  const { aim, physique } = figure
  const { scale } = physique
  const weight = settled[LANE.shift] * role
  const sway = Math.tanh(weight / 0.06)
  const lateHeading = headingFor(delayed, role) - headingFor(present, role)
  const isLeading = role === 1

  aim[POSE.hipHeight] = reachableHipLevel(actor, physique.hip * 0.992 + present[LANE.rise] * 0.04 * scale)
  aim[POSE.hipYaw] = sway * -0.07
  aim[POSE.hipPitch] = 0
  aim[POSE.hipRoll] = sway * 0.075
  aim[POSE.lean] = physique.stoop * 0.6 + (isLeading ? 0.03 : -0.02) - present[LANE.release] * (1 - present[LANE.lift]) * 0.05 + (isLeading ? present[LANE.lift] * 0.08 : 0)
  aim[POSE.twist] = lateHeading + sway * 0.12
  aim[POSE.sway] = sway * -0.17 + (isLeading ? present[LANE.lift] * 0.1 : 0)
  aim[POSE.sideShift] = 0

  turnFrom(pelvis, figure.heading + aim[POSE.hipYaw], 0, aim[POSE.hipRoll])
  turnBasis(chest, pelvis, aim[POSE.twist], aim[POSE.lean], aim[POSE.sway])
  const waistRise = physique.waist - physique.hip
  waist.x = figure.x + pelvis[3] * waistRise
  waist.y = figure.y + aim[POSE.hipHeight] + pelvis[4] * waistRise
  waist.z = figure.z + pelvis[5] * waistRise
  putOnChest(dancer, physique.shoulderSpread, physique.shoulder, 0, leftShoulder)
  putOnChest(dancer, -physique.shoulderSpread, physique.shoulder, 0, rightShoulder)

  const gaze = isLeading ? present[LANE.leaderGaze] : present[LANE.followerGaze]
  const lateLook = headingFor(settled, role) - headingFor(present, role)
  const chestTurn = aim[POSE.hipYaw] + aim[POSE.twist]
  const partnerTurn = headingTowardsPartner(figure.heading, role)
  aim[POSE.headYaw] = 0.95 * Math.tanh((lateLook - chestTurn + mix(0.42, partnerTurn, gaze)) / 0.95)
  const eyes = physique.chin + physique.headHeight * 0.5
  const partnerPhysique = partner.actor.figure.physique
  const partnerEyes = partnerPhysique.chin + partnerPhysique.headHeight * 0.5
  aim[POSE.headPitch] = -aim[POSE.lean] * 0.8 + 0.04 + gaze * Math.atan2(eyes - partnerEyes, floor.closeness + present[LANE.gap]) * 0.8
  aim[POSE.headRoll] = sway * 0.035 - (isLeading ? 0 : present[LANE.lift] * 0.14)
}

function headingTowardsPartner(heading: number, role: 1 | -1) {
  const facing = present[LANE.spin] + (role === 1 ? 0 : Math.PI)
  return Math.sin(facing - heading) * 0.8
}

function putOnChest({ actor, chest, waist }: Dancer, across: number, height: number, ahead: number, target: Point) {
  const rise = height - actor.physique.waist
  target.x = waist.x + chest[0] * across + chest[3] * rise + chest[6] * ahead
  target.y = waist.y + chest[1] * across + chest[4] * rise + chest[7] * ahead
  target.z = waist.z + chest[2] * across + chest[5] * rise + chest[8] * ahead
}

function keepWithinReach({ actor, leftShoulder, rightShoulder }: Dancer, side: Side, target: Point) {
  const shoulder = side === 'left' ? leftShoulder : rightShoulder
  const { upperArm, reach } = actor.physique
  const longest = (upperArm + reach) * 0.985
  const comfortable = longest * 0.88
  const distance = Math.hypot(target.x - shoulder.x, target.y - shoulder.y, target.z - shoulder.z)
  if (distance <= comfortable) return
  const allowed = comfortable + (longest - comfortable) * Math.tanh((distance - comfortable) / (longest - comfortable))
  const share = allowed / distance
  target.x = mix(shoulder.x, target.x, share)
  target.y = mix(shoulder.y, target.y, share)
  target.z = mix(shoulder.z, target.z, share)
}

function joinHands(leader: Dancer, follower: Dancer, handLevel: number) {
  const leading = leader.actor.figure
  const following = follower.actor.figure
  const lift = present[LANE.lift]
  const opened = present[LANE.release] * (1 - lift)
  const scale = (leading.physique.scale + following.physique.scale) / 2
  const spin = delayed[LANE.spin]
  const aside = mix(0.42 + present[LANE.rise] * 0.025, 0.24, opened) * scale
  const shoulderLevel = Math.min(leading.physique.shoulder, following.physique.shoulder) * handLevel
  const level = leading.y + mix(shoulderLevel, 1.06 * scale, opened) + settled[LANE.rise] * 0.03
  const { headHeight, chin } = following.physique
  putOnChest(follower, -0.11 * scale, chin + headHeight + 0.2 * scale, 0.03 * scale, grip)
  const towardsLeader = 0.04 * scale
  const overheadX = grip.x - Math.sin(present[LANE.spin]) * towardsLeader
  const overheadZ = grip.z - Math.cos(present[LANE.spin]) * towardsLeader
  const inward = smoothly(lift)
  joined.x = mix((leading.x + following.x) / 2 + Math.cos(spin) * aside, overheadX, inward)
  joined.y = mix(level, grip.y, lift)
  joined.z = mix((leading.z + following.z) / 2 - Math.sin(spin) * aside, overheadZ, inward)
  keepWithinReach(follower, 'right', joined)
  keepWithinReach(leader, 'left', joined)
  const apartX = Math.sin(spin) * 0.012
  const apartZ = Math.cos(spin) * 0.012
  leading.holdHandAt('left', joined.x - apartX, joined.y, joined.z - apartZ)
  following.holdHandAt('right', joined.x + apartX, joined.y, joined.z + apartZ)
}

function restOnPartner(dancer: Dancer, partner: Dancer) {
  const { actor, role } = dancer
  const { figure, physique } = actor
  const { scale, shoulderSpread } = physique
  const partnerPhysique = partner.actor.physique
  const side: Side = role === 1 ? 'right' : 'left'
  const release = present[LANE.release]
  const isFollower = role === -1
  if (isFollower) {
    const height = Math.min(partnerPhysique.shoulder + 0.045 * partnerPhysique.scale, physique.shoulder + 0.12 * scale)
    putOnChest(partner, -partnerPhysique.shoulderSpread * 1.02, height, 0.02 * scale, joined)
  } else {
    putOnChest(partner, 0.185 * partnerPhysique.girth, 1.2 * partnerPhysique.scale, -0.02 * partnerPhysique.girth, joined)
  }
  const swing = settled[LANE.shift] * role
  const openness = 1 - present[LANE.lift]
  putOnChest(
    dancer,
    -role * (shoulderSpread + mix(0.1, 0.23, openness) * scale),
    mix(1.02, 1.1, openness) * scale + swing * 0.12,
    mix(0.2, 0.1, openness) * scale,
    grip
  )
  joined.x = mix(joined.x, grip.x, release)
  joined.y = mix(joined.y, grip.y, release)
  joined.z = mix(joined.z, grip.z, release)
  keepWithinReach(dancer, side, joined)
  figure.holdHandAt(side, joined.x, joined.y, joined.z)
}

export function choreograph(leading: DancePartner, following: DancePartner, spot: Spot, couple: number) {
  const manner = COUPLES[couple]
  const score = new DanceScore(manner)
  const leader = createDancer(leading, 1, score)
  const follower = createDancer(following, -1, score)
  const dancers = [leader, follower]
  const { physique: tall } = leading
  const { physique: short } = following
  const floor: Floor = {
    x: spot.position.x,
    y: spot.position.y + PAINT_LEVEL,
    z: spot.position.z,
    startAngle: (couple / COUPLES.length) * Math.PI * 2 - score.pace * manner.startBeat,
    closeness: 0.06 + (tall.scale + short.scale) * 0.2 + (tall.belly + short.belly) * 0.05,
  }
  for (const dancer of dancers) spreadSteps(floor, score, dancer)

  function takeTheFloor() {
    for (const { actor } of dancers) {
      const { figure } = actor
      figure.y = floor.y
      figure.relax()
      figure.footing = 'choreographed'
      figure.poseRate = DIRECT_POSE_RATE
    }
  }

  function dance(elapsed: number) {
    const beat = elapsed / SECONDS_PER_BEAT + manner.startBeat
    score.read(beat, present)
    score.read(beat - SHOULDER_DELAY, delayed)
    score.read(beat - WEIGHT_DELAY, settled)
    for (const dancer of dancers) {
      const { figure } = dancer.actor
      locate(floor, present, dancer.role)
      const shift = settled[LANE.shift] * figure.physique.scale
      figure.x = place.x + Math.cos(present[LANE.spin]) * shift
      figure.z = place.z - Math.sin(present[LANE.spin]) * shift
      figure.heading = place.heading
      placeFeet(floor, score, beat, dancer, manner.energy)
      carryBody(floor, dancer, dancer === leader ? follower : leader)
    }
    joinHands(leader, follower, manner.handLevel)
    restOnPartner(leader, follower)
    restOnPartner(follower, leader)
  }

  return { takeTheFloor, dance }
}

export function leadCouple(casting: Casting, spot: Spot, couple: number): Act[] {
  const rank = 0.12 + ((couple * 0.27) % 0.8)
  const pair = [0, 1].map(() => casting.enlist(rank, { isFree: false, isBare: true })).sort((first, second) => second.physique.scale - first.physique.scale)
  const { takeTheFloor, dance } = choreograph(pair[0], pair[1], spot, couple)
  takeTheFloor()

  return [
    {
      update(mood: Mood) {
        const keenness = isRainy(mood) ? 0.12 : 0.85 + mood.nightShare * 0.5
        let isSeen = false
        for (const actor of pair) {
          actor.figure.isWanted = shouldAppear(actor, mood, keenness)
          if (actor.figure.isWanted || actor.figure.presence > 0) isSeen = true
        }
        if (isSeen) dance(mood.elapsed)
      },
    },
  ]
}

export function danceTogether(casting: Casting, spot: Spot): Act[] {
  return COUPLES.flatMap((_, couple) => leadCouple(casting, spot, couple))
}
