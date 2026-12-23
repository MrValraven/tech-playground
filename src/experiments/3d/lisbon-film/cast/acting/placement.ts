import { Vector3 } from 'three'
import type { Figure } from '../../../alfama-tram/people/figure'
import { POSE } from '../../../alfama-tram/people/figure'
import { flightNear, glideLevel } from '../../../alfama-tram/people/treads'
import { groundHeight } from '../../../alfama-tram/terrain'
import { clamp, mix, smooth } from '../body/turning'
import type { Seat } from '../body/cloth/skirtMotion'
import { placeOnPath } from './paths'
import type { PathPoint } from './paths'

type Footing = 'ground' | 'platform' | 'seat'

const FURTHEST_CARRY = 1.5
const LONGEST_STEP = 0.45
const SHARPEST_TURN = 0.6
const SLIDING_OFF = 0.36
const HANDS_LEAVE = 0.5
const moved = new Vector3()

export class Placement {
  private readonly currentFigure: () => Figure
  private readonly carried: (offset: Vector3) => void
  private footing: Footing = 'ground'
  private readonly bench: Seat = { level: 0, x: 0, z: 0, heading: 0, depth: 0 }
  private rising = 1
  private riseSeconds = 1.4

  constructor(currentFigure: () => Figure, carried: (offset: Vector3) => void) {
    this.currentFigure = currentFigure
    this.carried = carried
  }

  get seat() {
    return this.footing === 'seat' && (this.rising >= 1 || this.rising < SLIDING_OFF) ? this.bench : null
  }

  reset() {
    this.footing = 'ground'
    this.rising = 1
  }

  stepTo(x: number, z: number, heading: number) {
    const figure = this.currentFigure()
    const turned = Math.abs(Math.atan2(Math.sin(heading - figure.heading), Math.cos(heading - figure.heading)))
    const isLeap = figure.presence > 0 && (turned > SHARPEST_TURN || Math.hypot(x - figure.x, z - figure.z) > LONGEST_STEP)
    this.settleOnGround(figure, x, z, heading)
    if (isLeap) this.appear(heading)
    return isLeap
  }

  private settleOnGround(figure: Figure, x: number, z: number, heading: number) {
    const ground = groundHeight(x, z)
    figure.x = x
    figure.z = z
    figure.y = glideLevel(x, z, ground)
    figure.flight = flightNear(x, figure.y, z)
    figure.heading = heading
    figure.ground = groundHeight
    if (figure.footing === 'seated') figure.footing = 'standing'
    this.footing = 'ground'
    this.rising = 1
  }

  enter(x: number, z: number, heading: number) {
    this.stepTo(x, z, heading)
    this.appear(heading)
  }

  private appear(heading: number) {
    const figure = this.currentFigure()
    figure.placeAt(figure.x, figure.y, figure.z, heading)
    figure.isWanted = true
    figure.presence = 1
  }

  standAt(x: number, y: number, z: number, heading: number) {
    const figure = this.currentFigure()
    const distance = Math.hypot(x - figure.x, y - figure.y, z - figure.z)
    if (this.footing === 'platform' && figure.presence > 0 && distance < FURTHEST_CARRY) {
      this.carryAlong(figure, x, y, z, heading)
      return false
    }
    this.footing = 'platform'
    this.rising = 1
    this.settleOn(figure, x, y, z)
    figure.footing = 'standing'
    this.appear(heading)
    return true
  }

  private settleOn(figure: Figure, x: number, y: number, z: number) {
    figure.x = x
    figure.y = y
    figure.z = z
    figure.flight = undefined
    figure.ground = () => figure.y
  }

  private carryAlong(figure: Figure, x: number, y: number, z: number, heading: number) {
    moved.set(x - figure.x, y - figure.y, z - figure.z)
    const turned = heading - figure.heading
    const cosine = Math.cos(turned)
    const sine = Math.sin(turned)
    for (const foot of figure.feet) {
      const offsetX = foot.x - figure.x
      const offsetZ = foot.z - figure.z
      foot.x = x + offsetX * cosine + offsetZ * sine
      foot.z = z - offsetX * sine + offsetZ * cosine
      foot.y += moved.y
      foot.yaw += turned
    }
    figure.x = x
    figure.y = y
    figure.z = z
    figure.heading = heading
    figure['lastX'] = x
    figure['lastY'] = y
    figure['lastZ'] = z
    figure['bodyLevel'] += moved.y
    figure['hipLevel'] += moved.y
    this.carried(moved)
  }

  sitOn(x: number, seatHeight: number, z: number, heading: number, floor = groundHeight(x, z)) {
    const figure = this.currentFigure()
    const { physique, aim } = figure
    const { scale, girth } = physique
    const { bench } = this
    if (this.footing === 'seat' && this.rising >= 1 && bench.x === x && bench.z === z && bench.level === seatHeight && bench.heading === heading) return false
    this.settleOn(figure, x, floor, z)
    this.footing = 'seat'
    this.rising = 1
    Object.assign(bench, { level: seatHeight, x, z, heading, depth: 0.3 * scale })
    figure.footing = 'seated'
    aim[POSE.hipHeight] = seatHeight - floor + 0.085 * girth ** 0.5
    aim[POSE.lean] = 0.05 + physique.stoop
    figure.seatedReach = 0.39 * scale
    figure.stagger = 0.025
    const lap = seatHeight - floor + 0.165 * scale
    figure.holdHand('left', 0.095 * scale, lap, 0.25 * scale)
    figure.holdHand('right', -0.095 * scale, lap, 0.24 * scale)
    this.appear(heading)
    return true
  }

  rise(seconds: number) {
    if (this.footing !== 'seat' || this.rising < 1) return
    this.rising = 0
    this.riseSeconds = Math.max(0.3, seconds)
    const figure = this.currentFigure()
    figure.footing = 'choreographed'
  }

  advance(frameTime: number) {
    if (this.rising >= 1) return
    const figure = this.currentFigure()
    const { physique, aim } = figure
    this.rising = clamp(this.rising + frameTime / this.riseSeconds, 0, 1)
    const forward = figure.seatedReach * 0.96 * smooth(this.rising, 0.05, 0.72)
    figure.x = this.bench.x + Math.sin(figure.heading) * forward
    figure.z = this.bench.z + Math.cos(figure.heading) * forward
    const seated = this.bench.level - figure.y + 0.085 * physique.girth ** 0.5
    aim[POSE.hipHeight] = mix(seated, physique.hip * 0.992, smooth(this.rising, 0.28, 1))
    aim[POSE.lean] = physique.stoop + 0.62 * smooth(this.rising, 0, 0.34) * (1 - smooth(this.rising, 0.4, 1))
    if (this.rising > HANDS_LEAVE && figure.aim[POSE.leftHold] === 1 && figure.aim[POSE.rightHold] === 1) {
      figure.setArm('left', 0.08, 0.09, 0.25)
      figure.setArm('right', 0.08, 0.09, 0.25)
    }
    if (this.rising < 1) return
    figure.footing = 'standing'
    figure.ground = groundHeight
    figure.stagger = 0
    this.footing = 'ground'
  }

  followPath(points: readonly PathPoint[], distance: number) {
    const { x, z, heading } = placeOnPath(points, distance)
    const isLeap = this.stepTo(x, z, heading)
    const figure = this.currentFigure()
    if (figure.footing !== 'choreographed') figure.footing = 'walking'
    return isLeap
  }
}
