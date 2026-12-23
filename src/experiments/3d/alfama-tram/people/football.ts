import type { Spot } from '../neighbourhood'
import { groundHeight } from '../terrain'
import type { Act, Actor, Casting } from './casting'
import { isRainy, shouldAppear } from './casting'
import { POSE, turnFrom, turnTowards } from './figure'
import type { Triple } from './figureMesh'
import { lookTowards, rest } from './gestures'
import { createBasis } from './jointFrames'
import type { JointFrames } from './jointFrames'
import { JOINT } from './physique'
import { sketchBall } from './sketchProps'
import { randomBetween } from '../random'

const BALL_RADIUS = 0.13
const GRAVITY = 9.8
const BOUNCE = 0.62
const PLAYER_COUNT = 5
const ORIGIN: Triple = [0, 0, 0]
const basis = createBasis()

function levelReach(spot: Spot, directionX: number, directionZ: number, longest: number) {
  const { x, y, z } = spot.position
  let reach = 0
  while (reach < longest && Math.abs(groundHeight(x + directionX * (reach + 0.5), z + directionZ * (reach + 0.5)) - y) < 0.06) reach += 0.1
  return reach
}

export function kickAbout(casting: Casting, spot: Spot): Act {
  const { random } = casting
  const { x: centerX, y: floor, z: centerZ } = spot.position
  const field = {
    left: centerX - levelReach(spot, -1, 0, 3.4),
    right: centerX + levelReach(spot, 1, 0, 3.4),
    back: centerZ - levelReach(spot, 0, -1, 2),
    front: centerZ + levelReach(spot, 0, 1, 2),
  }
  const width = field.right - field.left
  const depth = field.front - field.back
  const players = Array.from({ length: PLAYER_COUNT }, (_, index) => {
    const actor: Actor = casting.enlist(0.05 + index * 0.17, { age: 'child', isFree: false, isBare: true })
    const angle = (index / PLAYER_COUNT) * Math.PI * 2
    const homeX = (field.left + field.right) / 2 + Math.sin(angle) * width * 0.4
    const homeZ = (field.back + field.front) / 2 + Math.cos(angle) * depth * 0.4
    actor.figure.placeAt(homeX, floor, homeZ, angle + Math.PI)
    return { actor, homeX, homeZ, kick: 0 }
  })
  const ballRow = casting.claimRow()
  sketchBall({ solid: casting.solid, detail: casting.detail })
  const ball = { x: centerX, y: floor + BALL_RADIUS, z: centerZ, speedX: 0, speedY: 0, speedZ: 0, roll: 0, heading: 0 }
  let chaser = 0
  let touchDelay = 0.6
  let isBallOut = false

  const keepInside = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

  const passBall = (from: number) => {
    const candidates = players.map((_, index) => index).filter(index => index !== from && players[index].actor.figure.isWanted)
    if (candidates.length === 0) return
    const next = candidates[Math.floor(random() * candidates.length)]
    const receiver = players[next]
    const targetX = receiver.actor.figure.x + randomBetween(random, -0.35, 0.35)
    const targetZ = receiver.actor.figure.z + randomBetween(random, -0.25, 0.25)
    const flight = randomBetween(random, 0.55, 0.95)
    const isLofted = random() < 0.55
    ball.speedX = (targetX - ball.x) / flight
    ball.speedZ = (targetZ - ball.z) / flight
    ball.speedY = isLofted ? GRAVITY * flight * 0.36 : 0.9
    players[from].kick = 1
    chaser = next
    touchDelay = flight * 0.7
  }

  const moveBall = (frameTime: number) => {
    ball.speedY -= GRAVITY * frameTime
    ball.x += ball.speedX * frameTime
    ball.y += ball.speedY * frameTime
    ball.z += ball.speedZ * frameTime
    const rest = floor + BALL_RADIUS
    if (ball.y < rest) {
      ball.y = rest
      ball.speedY = ball.speedY < -0.7 ? -ball.speedY * BOUNCE : 0
      const grip = Math.exp(-(ball.speedY === 0 ? 0.9 : 0.4) * frameTime * 2)
      ball.speedX *= grip
      ball.speedZ *= grip
    }
    if (ball.x < field.left || ball.x > field.right) {
      ball.speedX *= -0.5
      ball.x = keepInside(ball.x, field.left, field.right)
    }
    if (ball.z < field.back || ball.z > field.front) {
      ball.speedZ *= -0.5
      ball.z = keepInside(ball.z, field.back, field.front)
    }
    const pace = Math.hypot(ball.speedX, ball.speedZ)
    if (pace > 0.1) ball.heading = Math.atan2(ball.speedX, ball.speedZ)
    ball.roll += (pace * frameTime) / BALL_RADIUS
  }

  return {
    update(mood) {
      const { frameTime, elapsed } = mood
      for (const { actor } of players) actor.figure.isWanted = shouldAppear(actor, mood, isRainy(mood) ? 0.35 : 1.15)
      isBallOut = players.filter(({ actor }) => actor.figure.presence > 0.5).length >= 2
      moveBall(frameTime)
      touchDelay -= frameTime
      if (!players[chaser].actor.figure.isWanted) chaser = Math.max(0, players.findIndex(({ actor }) => actor.figure.isWanted))
      players.forEach((player, index) => {
        const { figure, seed } = player.actor
        const isChasing = index === chaser
        const lead = 0.25
        const targetX = isChasing ? keepInside(ball.x + ball.speedX * lead, field.left, field.right) : player.homeX + Math.sin(elapsed * 0.6 + seed) * 0.6
        const targetZ = isChasing ? keepInside(ball.z + ball.speedZ * lead, field.back, field.front) : player.homeZ + Math.cos(elapsed * 0.47 + seed) * 0.4
        const gapX = targetX - figure.x
        const gapZ = targetZ - figure.z
        const gap = Math.hypot(gapX, gapZ)
        const pace = Math.min(isChasing ? 2.8 : 1.3, Math.max(0, gap - 0.22) * 2.6)
        const isMoving = pace > 0.15
        const lookX = isMoving ? gapX : ball.x - figure.x
        const lookZ = isMoving ? gapZ : ball.z - figure.z
        figure.heading = turnTowards(figure.heading, Math.atan2(lookX, lookZ), 1 - Math.exp(-7 * frameTime))
        if (isMoving) {
          figure.x += Math.sin(figure.heading) * pace * frameTime
          figure.z += Math.cos(figure.heading) * pace * frameTime
        }
        figure.y = floor
        figure.footing = isMoving ? 'walking' : 'standing'
        rest(figure, elapsed, seed)
        figure.setArm('left', 0.1, 0.42, 0.7)
        figure.setArm('right', 0.1, 0.42, 0.7)
        lookTowards(figure, ball.x, ball.z, ball.y)
        player.kick = Math.max(0, player.kick - frameTime * 2.6)
        if (player.kick > 0) {
          const swing = Math.sin((1 - player.kick) * Math.PI)
          figure.poseRate = 20
          figure.aim[POSE.lean] = -0.16 * swing
          figure.setArm('left', 0.7 * swing, 0.7, 0.4)
          figure.setArm('right', -0.5 * swing, 0.6, 0.4)
          figure.kickReach = swing
        } else figure.kickReach = 0
        const isAtBall = Math.hypot(ball.x - figure.x, ball.z - figure.z) < 0.5 && ball.y < floor + 0.55
        if (isChasing && isAtBall && touchDelay <= 0 && isBallOut) passBall(index)
      })
    },
    finish(frames: JointFrames) {
      if (!isBallOut) {
        frames.hide(ballRow)
        return
      }
      turnFrom(basis, ball.heading, ball.roll, 0)
      frames.begin(ballRow, ball.x, ball.y, ball.z, 1)
      frames.write(JOINT.hips, basis, ball.x, ball.y, ball.z, ORIGIN)
    },
  }
}
