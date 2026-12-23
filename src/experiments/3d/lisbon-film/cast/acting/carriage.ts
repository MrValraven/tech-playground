import type { Figure } from '../../../alfama-tram/people/figure'
import { randomBetween } from '../../../alfama-tram/random'
import { clamp, smooth } from '../body/turning'
import { Chance } from './chance'
import type { Gaze } from './gaze'
import { Spring } from './spring'

const FURTHEST_LEAN = 0.7
const FURTHEST_TILT = 0.5
const TWIST_FOLLOWED = 0.24
const NOD_FOLLOWED = 0.13
const FOLLOWING_SECONDS = 0.95
const TILTING_SECONDS = 1.5
const GLANCE_REST = 0.7
const STOP_STIFFNESS = 38
const STOP_DAMPING = 7
const STOP_CARRY = 0.42
const HURRIED_LEAN = 0.15

export const paceOf = ({ footing, speed }: Figure) => (footing === 'walking' ? speed : 0)
export const hurryOf = (figure: Figure) => smooth(paceOf(figure), 1.05, 2)

export class Carriage {
  headTilt = 0
  forward = 0
  chestYaw = 0
  chestPitch = 0
  private readonly chance: Chance
  private readonly directedTilt = new Spring()
  private readonly directedLean = new Spring()
  private readonly naturalTilt = new Spring()
  private readonly chestTwist = new Spring()
  private readonly chestNod = new Spring()
  private untilTilt = 2
  private sinceTilt = 0
  private carried = 0
  private carriedSpeed = 0
  private lastSpeed = 0

  constructor(seed: number) {
    this.chance = new Chance(seed)
  }

  reset() {
    this.chance.reset()
    for (const spring of [this.directedTilt, this.directedLean, this.naturalTilt, this.chestTwist, this.chestNod]) spring.reset()
    this.headTilt = this.forward = this.chestYaw = this.chestPitch = 0
    this.untilTilt = 2
    this.sinceTilt = 0
    this.carried = this.carriedSpeed = this.lastSpeed = 0
  }

  tiltHead(angle: number, seconds: number) {
    this.directedTilt.aim(clamp(angle, -FURTHEST_TILT, FURTHEST_TILT), seconds)
  }

  lean(forward: number, seconds: number) {
    this.directedLean.aim(clamp(forward, -FURTHEST_LEAN, FURTHEST_LEAN), seconds)
  }

  advance(gaze: Gaze, figure: Figure, liveliness: number, frameTime: number) {
    this.tiltNaturally(gaze.isShifting, frameTime)
    this.carryOn(paceOf(figure), frameTime)
    this.chestTwist.aim(gaze.turnedYaw * TWIST_FOLLOWED, FOLLOWING_SECONDS)
    this.chestNod.aim(gaze.turnedPitch * NOD_FOLLOWED, FOLLOWING_SECONDS)
    for (const spring of [this.directedTilt, this.directedLean, this.naturalTilt, this.chestTwist, this.chestNod]) spring.advance(frameTime)
    this.headTilt = this.directedTilt.value + this.naturalTilt.value * liveliness
    this.forward = this.directedLean.value + this.carried * liveliness + HURRIED_LEAN * hurryOf(figure)
    this.chestYaw = this.chestTwist.value * liveliness
    this.chestPitch = this.chestNod.value * liveliness
  }

  private tiltNaturally(isShifting: boolean, frameTime: number) {
    this.untilTilt -= frameTime
    this.sinceTilt += frameTime
    const isGlancing = isShifting && this.sinceTilt > GLANCE_REST
    if (this.untilTilt > 0 && !isGlancing) return
    this.sinceTilt = 0
    this.untilTilt = randomBetween(this.chance.next, 2.6, 5.4)
    this.naturalTilt.aim(randomBetween(this.chance.next, -0.05, 0.05), TILTING_SECONDS)
  }

  private carryOn(speed: number, frameTime: number) {
    const lost = Math.max(0, this.lastSpeed - speed)
    this.lastSpeed = speed
    this.carriedSpeed += lost * STOP_CARRY - (this.carried * STOP_STIFFNESS + this.carriedSpeed * STOP_DAMPING) * frameTime
    this.carried += this.carriedSpeed * frameTime
  }
}
