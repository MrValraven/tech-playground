import { MathUtils, Matrix4, Vector3 } from 'three'

export const ROAD_HALF_WIDTH = 2.2
export const PAVEMENT_EDGE = 3.5
export const PAVEMENT_LIFT = 0.13
export const RAIL_OFFSET = 0.5
export const WIRE_HEIGHT = 5.3
export const HOUSE_DEPTH = 5.5
export const BACK_RISE = 2.6

const EASE_LENGTH = 1.4
const softRamp = (distance: number) => EASE_LENGTH * Math.log1p(Math.exp(distance / EASE_LENGTH))
const rampBetween = (x: number, from: number, to: number) => softRamp(x - from) - softRamp(x - to)

export function streetHeight(x: number) {
  return 0.2 * rampBetween(x, -16.5, 12.5) + 0.09 * rampBetween(x, 27, 41) - 0.07 * softRamp(-27 - x)
}

export function trackZ(x: number) {
  const climb = MathUtils.lerp(2.5, -1.9, MathUtils.smootherstep(x, -18, 18))
  return climb - 2.3 * MathUtils.smootherstep(-x, 20, 46) + 1.3 * MathUtils.smootherstep(x, 22, 46)
}

export function trackBend(x: number) {
  return (trackZ(x + 0.05) - trackZ(x - 0.05)) / 0.1
}

export function facadeTurn(x: number) {
  return -Math.atan(trackBend(x))
}

export function acrossStreet(x: number, lateral: number, lift = 0, target = new Vector3()) {
  const bend = trackBend(x)
  const length = Math.hypot(1, bend)
  return target.set(x - (bend / length) * lateral, streetHeight(x) + lift, trackZ(x) + lateral / length)
}

export function wirePoint(x: number, target = new Vector3()) {
  return target.set(x, streetHeight(x) + WIRE_HEIGHT, trackZ(x))
}

const tangent = new Vector3()
const upward = new Vector3()
const sideways = new Vector3()
const worldUp = new Vector3(0, 1, 0)

export function streetFrame(x: number, lateral: number, lift: number) {
  const slope = (streetHeight(x + 0.05) - streetHeight(x - 0.05)) / 0.1
  tangent.set(1, slope, trackBend(x)).normalize()
  sideways.crossVectors(tangent, worldUp).normalize()
  upward.crossVectors(sideways, tangent).normalize()
  return new Matrix4().makeBasis(tangent, upward, sideways).setPosition(acrossStreet(x, lateral, lift))
}

export function hillHeight(x: number) {
  return streetHeight(x) + BACK_RISE
}

export const UPPER_STREET = { from: -21, to: -17.2 }

export function upperStreetHeight(x: number) {
  return 5.6 + 5.8 * MathUtils.smoothstep(x, -46, 46) * 0.4 + 5.8 * 0.6 * MathUtils.clamp((x + 40) / 80, 0, 1)
}

export const CASTLE = { level: 15.8, left: -19, right: 17, front: -33.4, back: -39.2 }
export const HILLSIDE_FROM = -26.2

const unevenGround = (x: number, z: number) =>
  Math.sin(x * 0.7 + z * 0.4) * 0.22 + Math.sin(x * 0.31 - z * 0.9 + 1.7) * 0.3 + Math.sin(x * 1.9 + z * 1.3) * 0.08

export function hillsideHeight(x: number, z: number) {
  const base = upperStreetHeight(x) + 0.35
  const plateauShare = 1 - MathUtils.smoothstep(Math.abs(x + 1), 20.5, 38)
  const summit = MathUtils.lerp(base + 1.6, CASTLE.level, plateauShare)
  const climb = MathUtils.smoothstep(HILLSIDE_FROM - z, 0, HILLSIDE_FROM - CASTLE.front - 0.4)
  const roughness = Math.sin(climb * Math.PI) + (1 - plateauShare) * climb * 0.7
  return MathUtils.lerp(base, summit, climb) + unevenGround(x, z) * roughness
}
