import { MathUtils, Vector2 } from 'three'
import { pitchRadius } from './gearGeometry'

export const BEATS_PER_SECOND = 5
export const ESCAPE_TEETH = 15
export const ESCAPE_RADIUS = 2.2
export const ROLLER_PIN_RADIUS = 0.75

export const TRAIN = {
  barrelToCenter: { wheelTeeth: 84, pinionTeeth: 12, toothModule: 0.14 },
  centerToThird: { wheelTeeth: 80, pinionTeeth: 10, toothModule: 0.11 },
  thirdToFourth: { wheelTeeth: 75, pinionTeeth: 10, toothModule: 0.095 },
  fourthToEscape: { wheelTeeth: 80, pinionTeeth: 8, toothModule: 0.08 },
} as const

type GearPair = (typeof TRAIN)[keyof typeof TRAIN]

function centerDistance({ wheelTeeth, pinionTeeth, toothModule }: GearPair) {
  return pitchRadius(wheelTeeth, toothModule) + pitchRadius(pinionTeeth, toothModule)
}

function placedFrom(origin: Vector2, distance: number, degrees: number) {
  const angle = MathUtils.degToRad(degrees)
  return new Vector2(origin.x + distance * Math.cos(angle), origin.y + distance * Math.sin(angle))
}

const center = new Vector2(0, 0)
const barrel = placedFrom(center, centerDistance(TRAIN.barrelToCenter), 160)
const third = placedFrom(center, centerDistance(TRAIN.centerToThird), 40)
const fourth = placedFrom(third, centerDistance(TRAIN.thirdToFourth), -60)
const escape = placedFrom(fourth, centerDistance(TRAIN.fourthToEscape), -100)
const balance = new Vector2(-0.2, -6.9)

const angleBetween = (from: Vector2, to: Vector2) => Math.atan2(to.y - from.y, to.x - from.x)

export const LEVER_DIRECTION = angleBetween(escape, balance)
const pallet = placedFrom(escape, ESCAPE_RADIUS / Math.cos(Math.PI / 6), MathUtils.radToDeg(LEVER_DIRECTION))

export const PIVOTS = { barrel, center, third, fourth, escape, pallet, balance } as const

export const LEVER_LENGTH = pallet.distanceTo(balance) - ROLLER_PIN_RADIUS

const TOOTH_STEP = Math.PI / ESCAPE_TEETH
const LOCKED_TOOTH_ANGLE = LEVER_DIRECTION - Math.PI / 6 - TOOTH_STEP * 0.2
const UNLOCK_WINDOW = 0.05
const PALLET_SWING = MathUtils.degToRad(7)
const BALANCE_AMPLITUDE = MathUtils.degToRad(270)

function meshedAngle(drivingAngle: number, drivingTeeth: number, drivenTeeth: number, direction: number) {
  const toothRatio = drivingTeeth / drivenTeeth
  return direction + Math.PI - Math.PI / drivenTeeth + (direction - drivingAngle) * toothRatio
}

export interface MovementPose {
  barrel: number
  center: number
  third: number
  fourth: number
  escape: number
  pallet: number
  balance: number
}

export function movementPoseAt(beats: number): MovementPose {
  const nearestCrossing = Math.round(beats)
  const unlocking = MathUtils.smoothstep(beats - nearestCrossing, -UNLOCK_WINDOW, UNLOCK_WINDOW)
  const palletSide = nearestCrossing % 2 === 0 ? 1 : -1
  const escapeAngle = LOCKED_TOOTH_ANGLE + (nearestCrossing + unlocking) * TOOTH_STEP
  const fourthAngle = meshedAngle(
    escapeAngle,
    TRAIN.fourthToEscape.pinionTeeth,
    TRAIN.fourthToEscape.wheelTeeth,
    angleBetween(escape, fourth)
  )
  const thirdAngle = meshedAngle(
    fourthAngle,
    TRAIN.thirdToFourth.pinionTeeth,
    TRAIN.thirdToFourth.wheelTeeth,
    angleBetween(fourth, third)
  )
  const centerAngle = meshedAngle(
    thirdAngle,
    TRAIN.centerToThird.pinionTeeth,
    TRAIN.centerToThird.wheelTeeth,
    angleBetween(third, center)
  )
  const barrelAngle = meshedAngle(
    centerAngle,
    TRAIN.barrelToCenter.pinionTeeth,
    TRAIN.barrelToCenter.wheelTeeth,
    angleBetween(center, barrel)
  )
  return {
    barrel: barrelAngle,
    center: centerAngle,
    third: thirdAngle,
    fourth: fourthAngle,
    escape: escapeAngle,
    pallet: palletSide * PALLET_SWING * (unlocking * 2 - 1),
    balance: -BALANCE_AMPLITUDE * Math.sin(Math.PI * beats),
  }
}
