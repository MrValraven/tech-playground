import { Matrix4, Vector3 } from 'three'
import type { Performer } from '../../cast/performer'
import type { FilmWorld } from '../../stage/filmWorld'

const EASTWARD = 1
const FLOOR_BELOW_DECK = 0.16
const PEAK_FROM_EYES = new Vector3(-0.06, 0.05, 0.007)
const BESIDE_THE_FACE = new Vector3(-0.26, -0.2, 0.18)

const floor = new Vector3()
const handle = new Vector3()
const peak = new Vector3()
const ahead = new Vector3()
const beside = new Vector3()
const touching = new Vector3()
const direction = new Vector3()
const nodding = new Vector3()
const headTurn = new Matrix4()

export function boardTram({ tram, graca }: FilmWorld, tramX: number, stepsBack = 0) {
  tram.placeAt(tramX, EASTWARD)
  tram.driverSpot(floor).addScaledVector(tram.forward(ahead), -stepsBack)
  graca.standAt(floor.x, floor.y - FLOOR_BELOW_DECK, floor.z, tram.driverHeading())
}

export function steer({ tram, graca }: FilmWorld, side: 'left' | 'right', seconds = 0.4) {
  graca.setHand(side, 'grip', 0.85)
  graca.reachTo(side, tram.handleSpot(side, handle), seconds, 'grasp')
}

export function watchTheRails({ tram, graca }: FilmWorld) {
  graca.eyes(ahead)
  ahead.addScaledVector(tram.forward(floor), 12)
  ahead.y -= 1.4
  graca.lookAt(ahead)
}

export function touchCap({ tram, graca }: FilmWorld, share: number, metresAhead: number) {
  graca.headFrame(headTurn)
  graca.eyes(floor).addScaledVector(tram.forward(ahead), metresAhead)
  placeFromEyes(PEAK_FROM_EYES, floor, peak)
  placeFromEyes(BESIDE_THE_FACE, floor, beside)
  tram.handleSpot('right', handle)
  const near = 1 - share
  touching.copy(handle).multiplyScalar(near * near).addScaledVector(beside, 2 * near * share).addScaledVector(peak, share * share)
  graca.figure.setArm('right', 0.35, 0.02, 0.6)
  graca.setHand('right', 'flat', 0.35 + share * 0.45, 0.3)
  graca.reachTo('right', touching, 0.02, 'fingertips')
  graca.pointFingers('right', share > 0.02 ? direction.set(0.58, 0.81, 0).transformDirection(headTurn) : null)
  graca.turnPalm('right', share > 0.02 ? direction.set(0.6, -0.15, -0.75).transformDirection(headTurn) : null)
}

export function nodTo(graca: Performer, point: Vector3, share: number) {
  nodding.copy(point)
  nodding.y -= share * graca.eyes(floor).distanceTo(point) * 0.2
  graca.lookAt(nodding, 0.75 + share * 0.25)
}

const placeFromEyes = (offset: Vector3, eyes: Vector3, target: Vector3) =>
  target.copy(offset).transformDirection(headTurn).multiplyScalar(offset.length()).add(eyes)
