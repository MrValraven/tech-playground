import type { FigureCanvas, Finish, Triple } from './figureMesh'
import type { Act, Casting, Mood } from './casting'
import { turnFrom, turnTowards } from './figure'
import { createBasis, turnBasis } from './jointFrames'
import type { JointFrames } from './jointFrames'
import { pickFrom, randomBetween } from '../random'

const BONE = { body: 0, head: 2, leftWing: 3, rightWing: 5 } as const
const HEAD_PIVOT: Triple = [0, 0.19, 0.075]
const BODY_PIVOT: Triple = [0, 0.13, 0]
const LEFT_SHOULDER: Triple = [0.045, 0.165, 0.03]
const RIGHT_SHOULDER: Triple = [-0.045, 0.165, 0.03]
const SIZE = 1.25

function sketchPigeon(canvas: FigureCanvas, color: string, neckColor: string) {
  const body: Finish = { joints: [[BONE.body, 1]], color }
  canvas.solid.loft(
    [
      { at: [0, 0.115, -0.22], side: 0.03, front: 0.007 },
      { at: [0, 0.12, -0.13], side: 0.034, front: 0.026 },
      { at: [0, 0.13, -0.03], side: 0.062, front: 0.05, back: 0.055 },
      { at: [0, 0.145, 0.05], side: 0.058, front: 0.05, back: 0.062 },
      { at: [0, 0.175, 0.09], side: 0.032, front: 0.03, back: 0.045 },
    ],
    { ...body, axis: 'z', segments: 7, color: (_x, _y, z) => (z > 0.06 ? neckColor : z < -0.2 ? '#33373d' : color), start: 'round', end: 'round' }
  )
  canvas.solid.loft(
    [
      { at: [0, 0.165, 0.08], side: 0.032, front: 0.03 },
      { at: [0, 0.215, 0.09], side: 0.022, front: 0.023 },
      { at: [0, 0.245, 0.098], side: 0.024, front: 0.028 },
      { at: [0, 0.27, 0.095], side: 0.012, front: 0.014 },
    ],
    { joints: [[BONE.head, 1]], color: (_x, y) => (y < 0.22 ? neckColor : color), segments: 6, end: 'round' }
  )
  canvas.detail.loft(
    [
      { at: [0, 0.242, 0.115], side: 0.009, front: 0.009 },
      { at: [0, 0.232, 0.155], side: 0.002, front: 0.002 },
    ],
    { joints: [[BONE.head, 1]], color: '#4a4442', axis: 'z', segments: 4 }
  )
  for (const sign of [1, -1]) {
    canvas.detail.tube([[sign * 0.024, 0.1, 0.0], [sign * 0.026, 0.01, 0.005], [sign * 0.028, 0.004, 0.045]], 0.0055, { joints: [[BONE.body, 1]], color: '#c2554a' }, 3)
    const wing: Finish = { joints: [[sign > 0 ? BONE.leftWing : BONE.rightWing, 1]], color: (x, _y, z) => (Math.abs(x) > 0.22 || z < -0.075 ? '#3a3e45' : color) }
    canvas.solid.sculpt(2, 8, wing, (angle, level) => {
      const reach = level === 0 ? 1 : 0.02
      const along = (Math.cos(angle) + 1) / 2
      const depth = Math.sin(angle) * (0.062 - along * 0.025) * reach
      return [sign * (0.04 + (0.5 + (along - 0.5) * reach) * 0.3), 0.165 + level * 0.008, 0.012 + depth - along * 0.035]
    })
  }
}

interface Bird {
  row: number
  x: number
  z: number
  y: number
  heading: number
  pitch: number
  wait: number
  peck: number
  targetX: number
  targetZ: number
  fromX: number
  fromZ: number
  delay: number
  seed: number
  rank: number
  presence: number
  flap: number
}

export interface Roost {
  x: number
  y: number
  z: number
  reach: number
}

export type Threat = { x: number; y: number; z: number; isPresent: boolean }

const body = createBasis()
const part = createBasis()

export function flockPigeons(casting: Casting, roosts: Roost[], threats: readonly Threat[], count: number): Act {
  const { random } = casting
  let roost = 0
  let flight = 1
  let calm = randomBetween(random, 14, 24)
  const spread = (place: Roost) => {
    const angle = random() * Math.PI * 2
    const reach = Math.sqrt(random()) * place.reach
    return { x: place.x + Math.sin(angle) * reach, z: place.z + Math.cos(angle) * reach }
  }
  const birds: Bird[] = Array.from({ length: count }, (_, index) => {
    const row = casting.claimRow()
    const canvas = { solid: casting.solid, detail: casting.detail }
    sketchPigeon(canvas, pickFrom(random, ['#8d97a3', '#a3abb3', '#7a8390', '#c9c4bb', '#6b6f78']), pickFrom(random, ['#4d6b63', '#5d5a78', '#48645c']))
    const { x, z } = spread(roosts[0])
    return { row, x, z, y: roosts[0].y, heading: random() * 6.28, pitch: 0, wait: random() * 3, peck: 0, targetX: x, targetZ: z, fromX: x, fromZ: z, delay: 0, seed: random() * 100, rank: (index + 0.5) / count, presence: 0, flap: 0 }
  })

  const takeOff = () => {
    flight = 0
    calm = randomBetween(random, 24, 48)
    const next = roosts.length > 1 ? (roost + 1 + Math.floor(random() * (roosts.length - 1))) % roosts.length : roost
    for (const bird of birds) {
      const { x, z } = spread(roosts[next])
      bird.fromX = bird.x
      bird.fromZ = bird.z
      bird.targetX = x
      bird.targetZ = z
      bird.delay = random() * 0.09
    }
    return next
  }
  let previousLevel = roosts[0].y
  let isStartled = false

  const wanderAbout = (bird: Bird, place: Roost, mood: Mood) => {
    const { frameTime } = mood
    bird.y = place.y
    bird.pitch = 0
    bird.flap = 0
    bird.wait -= frameTime
    const gapX = bird.targetX - bird.x
    const gapZ = bird.targetZ - bird.z
    const gap = Math.hypot(gapX, gapZ)
    if (gap > 0.05 && bird.wait < 0) {
      bird.heading = turnTowards(bird.heading, Math.atan2(gapX, gapZ), 1 - Math.exp(-7 * frameTime))
      const pace = 0.3 * frameTime
      bird.x += Math.sin(bird.heading) * pace
      bird.z += Math.cos(bird.heading) * pace
      bird.peck = 0
      return
    }
    if (bird.wait < -0.1) {
      bird.wait = randomBetween(random, 1.4, 5)
      const near = spread(place)
      bird.targetX = bird.x + (near.x - bird.x) * 0.4
      bird.targetZ = bird.z + (near.z - bird.z) * 0.4
    }
    bird.peck = Math.max(0, Math.sin(mood.elapsed * 7 + bird.seed)) * (Math.sin(mood.elapsed * 0.9 + bird.seed) > -0.2 ? 1 : 0)
  }

  const soar = (bird: Bird, from: number, place: Roost, mood: Mood) => {
    const share = Math.min(1, Math.max(0, (flight - bird.delay) / (1 - 0.09)))
    if (share <= 0 || share >= 1) {
      if (share >= 1) bird.y = place.y
      bird.flap = 0
      return
    }
    const eased = share * share * (3 - 2 * share)
    const loop = Math.sin(share * Math.PI)
    const around = share * Math.PI * 2 + bird.seed * 0.01
    const nextX = bird.fromX + (bird.targetX - bird.fromX) * eased + Math.sin(around) * loop * 4.6
    const nextZ = bird.fromZ + (bird.targetZ - bird.fromZ) * eased + (1 - Math.cos(around)) * loop * 1.8
    const nextY = from + (place.y - from) * eased + loop ** 0.8 * (5 + (bird.seed % 1.6))
    const risen = nextY - bird.y
    const travelled = Math.hypot(nextX - bird.x, nextZ - bird.z)
    if (travelled > 0.0001) bird.heading = turnTowards(bird.heading, Math.atan2(nextX - bird.x, nextZ - bird.z), 0.25)
    bird.pitch += (-Math.atan2(risen, travelled + 0.02) * 0.6 - bird.pitch) * (1 - Math.exp(-8 * mood.frameTime))
    bird.x = nextX
    bird.y = nextY
    bird.z = nextZ
    bird.flap = 1
  }

  return {
    update(mood) {
      calm -= mood.frameTime
      const place = roosts[roost]
      if (flight >= 1) {
        isStartled = threats.some(({ x, y, z, isPresent }) => isPresent && Math.abs(y - place.y) < 1 && Math.hypot(x - place.x, z - place.z) < place.reach * 0.55)
        if (calm < 0 || (isStartled && calm < 14)) {
          previousLevel = place.y
          roost = takeOff()
        }
      } else flight = Math.min(1, flight + mood.frameTime / 5.6)
      for (const bird of birds) {
        const isWanted = mood.crowd > 0 && bird.rank < 0.25 + mood.crowd * (1 - mood.nightShare * 0.7)
        bird.presence = Math.min(1, Math.max(0, bird.presence + (isWanted ? 1.7 : -1.7) * mood.frameTime))
        if (flight < 1) soar(bird, previousLevel, roosts[roost], mood)
        else wanderAbout(bird, roosts[roost], mood)
      }
    },
    finish(frames: JointFrames) {
      for (const bird of birds) {
        if (bird.presence === 0) {
          frames.hide(bird.row)
          continue
        }
        const { x, y, z, heading, seed } = bird
        frames.begin(bird.row, x, y, z, bird.presence)
        turnFrom(body, heading, bird.pitch + bird.peck * 0.45, 0)
        const place = (basis: Float64Array, bone: number, pivot: Triple, wide = SIZE, deep = SIZE) => {
          const offsetY = (pivot[1] - BODY_PIVOT[1]) * SIZE
          const offsetX = pivot[0] * SIZE
          const offsetZ = pivot[2] * SIZE
          frames.write(
            bone,
            basis,
            x + body[0] * offsetX + body[3] * offsetY + body[6] * offsetZ,
            y + BODY_PIVOT[1] * SIZE + body[1] * offsetX + body[4] * offsetY + body[7] * offsetZ,
            z + body[2] * offsetX + body[5] * offsetY + body[8] * offsetZ,
            pivot,
            wide,
            SIZE,
            deep
          )
        }
        place(body, BONE.body, BODY_PIVOT)
        turnBasis(part, body, Math.sin(seed + flight * 9) * 0.2, bird.peck * 0.9, 0)
        place(part, BONE.head, HEAD_PIVOT)
        const beat = Math.sin(flight * 5.6 * 34 + seed) * 0.9 + 0.15
        const fold = 1 - bird.flap
        turnBasis(part, body, fold * 1.42, fold * 0.1, bird.flap * beat + fold * -0.35)
        place(part, BONE.leftWing, LEFT_SHOULDER, SIZE * (1 - fold * 0.36))
        turnBasis(part, body, fold * -1.42, fold * 0.1, -(bird.flap * beat + fold * -0.35))
        place(part, BONE.rightWing, RIGHT_SHOULDER, SIZE * (1 - fold * 0.36))
      }
    },
  }
}
