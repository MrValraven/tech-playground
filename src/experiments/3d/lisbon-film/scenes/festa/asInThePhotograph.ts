import { Vector3 } from 'three'
import type { Figure } from '../../../alfama-tram/people/figure'
import { POSE } from '../../../alfama-tram/people/figure'
import { mix } from '../../screenplay/easing'
import type { FilmWorld } from '../../stage/filmWorld'
import { FLOOR_LEVEL } from './danceFloor'

const CENTRE = new Vector3(-1.36, FLOOR_LEVEL, 20.3)
const HALF_PALM = 0.014
const PALM_UP = new Vector3(0, -1, 0)
const PALM_DOWN = new Vector3(0, 1, 0)
const WALTZ_KEPT = 0.5

interface Stance {
  across: number
  heading: number
  lean: number
  sway: number
  twist: number
  headRoll: number
}

interface Hold {
  graca: Stance
  celeste: Stance
  near: Vector3
  far: Vector3
}

const handInHand: Hold = {
  graca: { across: -0.29, heading: Math.PI / 2 - 0.35, lean: 0.02, sway: 0, twist: 0, headRoll: 0 },
  celeste: { across: 0.29, heading: -Math.PI / 2 + 0.35, lean: 0, sway: 0, twist: 0, headRoll: 0 },
  near: new Vector3(-0.03, 0.98, 0.2),
  far: new Vector3(-0.03, 1, -0.18),
}
const asPhotographed: Hold = {
  graca: { across: -0.33, heading: Math.PI / 2 - 0.62, lean: -0.1, sway: 0.1, twist: 0.06, headRoll: -0.1 },
  celeste: { across: 0.33, heading: -Math.PI / 2 + 0.62, lean: -0.12, sway: -0.12, twist: -0.06, headRoll: 0.12 },
  near: new Vector3(-0.05, 1.04, 0.22),
  far: new Vector3(-0.04, 1.17, -0.18),
}

const spot = new Vector3()
const nearHands = new Vector3()
const farHands = new Vector3()

function placeAround(angle: number, from: Vector3, to: Vector3, share: number, target: Vector3) {
  const across = mix(from.x, to.x, share)
  const ahead = mix(from.z, to.z, share)
  const sine = Math.sin(angle)
  const cosine = Math.cos(angle)
  return target.set(CENTRE.x + across * cosine + ahead * sine, CENTRE.y + mix(from.y, to.y, share), CENTRE.z - across * sine + ahead * cosine)
}

function stand(figure: Figure, from: Stance, to: Stance, angle: number, share: number) {
  const { x, z, heading, aim, feet } = figure
  const wanted = mix(from.heading, to.heading, share) + angle
  const turn = Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading))
  const across = mix(from.across, to.across, share)
  figure.x = CENTRE.x + across * Math.cos(angle)
  figure.z = CENTRE.z - across * Math.sin(angle)
  figure.heading = heading + turn
  const sine = Math.sin(turn)
  const cosine = Math.cos(turn)
  for (const foot of feet) {
    const aside = foot.x - x
    const ahead = foot.z - z
    foot.x = figure.x + aside * cosine + ahead * sine
    foot.z = figure.z - aside * sine + ahead * cosine
    foot.yaw += turn
  }
  aim[POSE.lean] = mix(from.lean, to.lean, share)
  aim[POSE.sway] = mix(from.sway, to.sway, share) + aim[POSE.sway] * WALTZ_KEPT
  aim[POSE.twist] = mix(from.twist, to.twist, share) + aim[POSE.twist] * WALTZ_KEPT
  aim[POSE.headRoll] = mix(from.headRoll, to.headRoll, share)
}

export function holdBothHands({ celeste, graca }: FilmWorld, angle: number, opened: number) {
  stand(graca.figure, handInHand.graca, asPhotographed.graca, angle, opened)
  stand(celeste.figure, handInHand.celeste, asPhotographed.celeste, angle, opened)
  placeAround(angle, handInHand.far, asPhotographed.far, opened, farHands)
  graca.figure.holdHandAt('left', farHands.x, farHands.y, farHands.z)
  celeste.figure.holdHandAt('right', farHands.x, farHands.y, farHands.z)
  placeAround(angle, handInHand.near, asPhotographed.near, opened, nearHands)
  graca.setHand('right', 'cup', 0.7, 0.4)
  graca.reachTo('right', spot.copy(nearHands).addScaledVector(PALM_UP, HALF_PALM), 0.3, 'palm', PALM_UP)
  celeste.setHand('left', 'cup', 0.7, 0.4)
  celeste.reachTo('left', spot.copy(nearHands).addScaledVector(PALM_DOWN, HALF_PALM), 0.3, 'palm', PALM_DOWN)
}
