import { Vector3 } from 'three'
import { TERRACE_LEVEL } from '../../../alfama-tram/terrain'
import type { Performer } from '../../cast/performer'
import { eased, mix } from '../../screenplay/easing'

export const PALMS_MEET = new Vector3(17.02, TERRACE_LEVEL + 1, 5.34)
export const TOUCH = 1.78

const PALM_BEYOND_PALM = 0.04
const INSIDE_THUMB = 0.013
const SKIN = { landing: 0.012, closed: 0.016 }
const CLOSED_AT = 2.38
const HOVER = 0.07
const COMING_FROM = 0.19

const alongGraca = new Vector3(1, -0.16, -0.12).normalize()
const outOfPalm = new Vector3(0.16, 1, 0.12).addScaledVector(alongGraca, -new Vector3(0.16, 1, 0.12).dot(alongGraca)).normalize()
const towardsThumb = new Vector3().crossVectors(alongGraca, outOfPalm).normalize()
const intoPalm = outOfPalm.clone().negate()
const towardsHerWrist = alongGraca.clone().negate().addScaledVector(towardsThumb, 0.05).normalize()
const spot = new Vector3()

export function offerHand(graca: Performer, meeting: Vector3, seconds: number) {
  if (seconds > TOUCH) graca.setHand('right', 'flat', 0.45, CLOSED_AT - TOUCH)
  else if (seconds > TOUCH - 0.6) graca.setHand('right', 'flat', 0.8, 0.45)
  else graca.setHand('right', 'offer', 0.7, 0.4)
  graca.turnPalm('right', outOfPalm)
  graca.pointFingers('right', alongGraca)
  graca.reachTo('right', meeting, 0.5, 'palm')
}

export function layHandInHers(celeste: Performer, meeting: Vector3, seconds: number) {
  const coming = 1 - eased(seconds, 0.35, TOUCH - 0.1)
  const above = 1 - eased(seconds, 0.95, TOUCH)
  const isArriving = seconds > TOUCH - 0.5
  celeste.setHand('left', isArriving ? 'flat' : 'reach', isArriving ? 0.5 : 0.8, 0.45)
  celeste.turnPalm('left', intoPalm)
  celeste.pointFingers('left', towardsHerWrist)
  spot
    .copy(meeting)
    .addScaledVector(alongGraca, PALM_BEYOND_PALM + coming * COMING_FROM)
    .addScaledVector(towardsThumb, -INSIDE_THUMB)
    .addScaledVector(outOfPalm, mix(SKIN.landing, SKIN.closed, eased(seconds, TOUCH, CLOSED_AT)) + above * HOVER)
  celeste.reachTo('left', spot, 0.4, 'palm')
}
