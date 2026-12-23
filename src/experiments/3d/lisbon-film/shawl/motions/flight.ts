import { Vector3 } from 'three'
import type { Air } from '../cloth/air'
import { blowOver } from '../cloth/air'
import type { ClothSimulation } from '../cloth/clothSimulation'
import { middleOf } from './grips'
import type { FlightShape } from './flightShape'
import { createSheetTurn, turnLikeCloth } from './sheetTurn'
import { rememberAll, rememberFields, rememberVectors } from '../memory'
import { billowInto, FlightFrame, pushAll } from './flightShape'

export type FlightPath = (seconds: number, target: Vector3) => void

const GLANCE = 1 / 60
const FOLLOWING = 70
const FOLLOWING_DRAG = 15
const HEAD_WIND = 1.5
const TAKE_OVER_SECONDS = 0.7

const ahead = new Vector3()
const here = new Vector3()
const behind = new Vector3()
const middle = new Vector3()
const middleBefore = new Vector3()
const push = new Vector3()

export interface FlightManner {
  pitch: number
  roll: number
  rollSwing: number
  yaw: number
  billow: number
  spread: number
}

export const createManner = (): FlightManner => ({ pitch: 0.5, roll: 0.45, rollSwing: 0.5, yaw: 0, billow: 1, spread: 0.93 })

export class Flight {
  readonly frame = new FlightFrame()
  readonly velocity = new Vector3()
  readonly travel = new Vector3(-1, 0, 0)
  readonly shape: FlightShape = { billow: 1, spread: 0.93, firmness: 1, turn: createSheetTurn() }
  private seconds = 0
  private aloftSeconds = 0
  private isTurnOpen = false
  private takeOver = 0
  private path: FlightPath | null = null

  begin(path: FlightPath, isAlreadyFlying: boolean) {
    this.path = path
    this.seconds = 0
    const isPassedOn = isAlreadyFlying && this.aloftSeconds > 0
    this.takeOver = isPassedOn ? this.takeOver * 0.5 : isAlreadyFlying ? 0 : 1
    this.isTurnOpen = isAlreadyFlying && !isPassedOn
    if (isPassedOn) return
    this.aloftSeconds = 0
    if (!isAlreadyFlying) Object.assign(this.shape.turn, createSheetTurn())
    path(0, here)
    path(GLANCE * 6, ahead)
    ahead.sub(here)
    if (ahead.lengthSq() > 1e-6) this.travel.copy(ahead).normalize()
  }

  end() {
    this.path = null
    this.aloftSeconds = 0
  }

  remember() {
    const { path, seconds, aloftSeconds, takeOver, isTurnOpen, travel, velocity, shape } = this
    const restoreShape = rememberAll(rememberVectors(travel, velocity), rememberFields(shape.turn))
    return () => {
      restoreShape()
      Object.assign(this, { path, seconds, aloftSeconds, takeOver, isTurnOpen })
    }
  }

  steer(cloth: ClothSimulation, air: Air, manner: FlightManner, frameTime: number, firmness = 1) {
    if (!this.path) return
    this.seconds += frameTime
    this.aloftSeconds += frameTime
    this.takeOver = Math.min(1, this.takeOver + frameTime / TAKE_OVER_SECONDS)
    const { seconds, aloftSeconds, velocity, travel, frame, shape } = this
    const hold = this.takeOver * this.takeOver * (3 - 2 * this.takeOver)
    this.path(seconds + GLANCE, ahead)
    this.path(seconds, here)
    this.path(Math.max(0, seconds - GLANCE), behind)
    velocity.subVectors(ahead, here).divideScalar(GLANCE)
    push.copy(ahead).add(behind).addScaledVector(here, -2).divideScalar(GLANCE * GLANCE).clampLength(0, 60)
    if (seconds < GLANCE) push.set(0, 0, 0)
    if (velocity.lengthSq() > 0.01) travel.lerp(middleBefore.copy(velocity).normalize(), 1 - Math.exp(-3 * frameTime)).normalize()
    const pitch = manner.pitch + Math.sin(aloftSeconds * 1.1 + 0.8) * 0.28
    const roll = manner.roll + Math.sin(aloftSeconds * 0.93 + 2.4) * manner.rollSwing
    const yaw = manner.yaw + Math.sin(aloftSeconds * 0.61) * 0.4
    frame.setFrom(travel, pitch, roll, yaw)
    if (this.isTurnOpen) turnLikeCloth(cloth, frame, shape.turn)
    this.isTurnOpen = false
    air.flow.copy(velocity).addScaledVector(travel, -HEAD_WIND)
    air.flow.y += 0.35
    air.liveliness = 0.75 * manner.billow
    air.weight = 2.4
    blowOver(cloth, air)
    middleOf(cloth.places, middle)
    middleOf(cloth.earlier, middleBefore)
    shape.billow = manner.billow
    shape.spread = manner.spread
    shape.firmness = firmness * (0.35 + 0.65 * hold)
    billowInto(cloth, frame, middle, velocity, aloftSeconds, shape)
    middleBefore.sub(middle).multiplyScalar(-300)
    push
      .addScaledVector(here.sub(middle), FOLLOWING * hold)
      .addScaledVector(velocity, FOLLOWING_DRAG * hold)
      .addScaledVector(middleBefore, -FOLLOWING_DRAG * hold)
    push.y += air.weight * hold
    pushAll(cloth, push.x, push.y, push.z)
  }
}
