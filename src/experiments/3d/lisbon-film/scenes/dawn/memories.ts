import { Euler, Vector3 } from 'three'
import { POSE } from '../../../alfama-tram/people/figure'
import type { Performer } from '../../cast/performer'
import { eased, mix } from '../../screenplay/easing'
import { move } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { BASKET_NEST } from '../../set/terrace'
import { createCarriedParcel } from './carriedParcel'
import { curveThrough } from './curve'

const NORTH = Math.PI
const PHOTOGRAPH = { x: BASKET_NEST.x + 0.02, z: BASKET_NEST.z + 0.004, turn: -0.012 }
const FACES = { x: PHOTOGRAPH.x - 0.004, z: PHOTOGRAPH.z - 0.014 }
const LIFT_BEGINS = 1.2
const HAND_RETURNS = 2.72
const { x: nestX, y: nestY, z: nestZ } = BASKET_NEST

const parcel = createCarriedParcel()
const parcelPose = { place: new Vector3(), attitude: new Euler() }
const liftPath = curveThrough([
  [nestX, nestY + 0.002, nestZ],
  [nestX, nestY + 0.17, nestZ + 0.01],
  [nestX - 0.12, nestY + 0.4, nestZ + 0.09],
  [nestX - 0.16, nestY + 0.74, nestZ + 0.46],
])
const spot = new Vector3()
const carried = new Vector3()
const facing = new Vector3()
const down = new Vector3(0, -1, 0)
const intoBasket = new Vector3(0, -0.55, -1)
const thumbSide = new Vector3(0.45, -1, 0)
const alongEdge = new Vector3(0.12, -0.42, -1)
const handSides = [
  { side: 'left', outward: -1 },
  { side: 'right', outward: 1 },
] as const

function bendOverBasket(celeste: Performer) {
  const { aim } = celeste.figure
  aim[POSE.lean] = 0.9
  aim[POSE.hipHeight] = celeste.physique.hip * 0.92
  celeste.enter(nestX + 0.04, 6.45, NORTH)
  celeste.lookAt(BASKET_NEST, 0.8)
}

const liftShare = (seconds: number) => eased(seconds, LIFT_BEGINS, 3.6)

function liftParcel(seconds: number) {
  const lift = liftShare(seconds)
  liftPath(lift, parcelPose.place)
  parcelPose.attitude.set(mix(0, 0.12, eased(lift, 0.15, 0.7)), 0, mix(0, 0.16, eased(lift, 0.12, 0.6)))
  parcel.placeAt(parcelPose, eased(lift, 0, 0.17))
  return lift
}

function restBesidePhotograph(celeste: Performer, above: number, caress: number, secondsToReach: number) {
  celeste.setHand('left', 'flat', 1, 0.3)
  celeste.turnPalm('left', thumbSide)
  celeste.pointFingers('left', alongEdge)
  celeste.reachTo('left', spot.set(PHOTOGRAPH.x - 0.134 - above * 0.5, nestY + 0.017 + above, PHOTOGRAPH.z + mix(0.044, 0.034, caress) + above), secondsToReach, 'palm')
}

const layPhotograph = ({ photograph }: Parameters<NonNullable<Shot['begin']>>[0]) =>
  photograph.layOn(PHOTOGRAPH.x, nestY + 0.0015, PHOTOGRAPH.z, PHOTOGRAPH.turn)

const terraceLight = (subject: Vector3) => ({
  hour: 6.3,
  rig: {
    subject,
    reach: 0.7,
    key: { from: [1.5, 1.1, 0.35] as [number, number, number], strength: 2.4 },
    fill: { from: [-1.2, 1.2, 1.4] as [number, number, number], strength: 0.7 },
  },
})

export const openBasket: Shot = {
  name: 'openBasket',
  from: atBar(2),
  to: atBar(3),
  prerollSeconds: 1,
  light: terraceLight(BASKET_NEST),
  begin(world) {
    const { celeste, shawl, terrace } = world
    terrace.setBasket('open')
    layPhotograph(world)
    bendOverBasket(celeste)
    parcel.placeAt({ place: BASKET_NEST, attitude: new Euler() })
    shawl.layFolded(BASKET_NEST, 0)
    for (const { side, outward } of handSides) {
      celeste.setHand(side, 'flat', 0.8, 0.2)
      celeste.turnPalm(side, down)
      celeste.pointFingers(side, intoBasket)
      celeste.reachTo(side, parcel.spot(outward * 0.12, 0.26, 0.2, spot), 0.3, 'palm')
    }
  },
  act({ celeste, shawl }, seconds, frameTime) {
    const lift = liftParcel(seconds)
    const isLiftBeginning = seconds >= LIFT_BEGINS && seconds - frameTime < LIFT_BEGINS
    if (isLiftBeginning) parcel.handOver(shawl, celeste)
    for (const { side, outward } of handSides) {
      if (seconds < 0.75) {
        const stroke = eased(seconds, 0.15, 0.75)
        celeste.reachTo(side, parcel.spot(outward * mix(0.05, 0.1, stroke), 0.082, mix(0.0, 0.03, stroke), spot), 0.75, 'palm')
        continue
      }
      if (side === 'left' && seconds > HAND_RETURNS) {
        restBesidePhotograph(celeste, 0.05, 0, 0.98)
        continue
      }
      celeste.setHand(side, 'cup', 1, 0.3)
      celeste.turnPalm(side, parcel.direction(-outward, 0.25, 0, facing))
      celeste.reachTo(side, parcel.spot(outward * mix(0.155, 0.1, eased(lift, 0.05, 0.4)), 0.02, 0.09, spot), 0.5, 'grasp')
    }
  },
  frame(camera, seconds) {
    move(
      camera,
      { from: [12.8, 7.18, 6.1], to: [13.53, 6.66, 5.95], focalLength: 56, aperture: 0.6 },
      { from: [12.84, 7.16, 6.06], to: [13.55, 6.63, 5.93], focalLength: 60, aperture: 0.6 },
      eased(seconds, -0.6, 4.4)
    )
    const basketDistance = camera.position.distanceTo(BASKET_NEST)
    liftPath(liftShare(seconds), carried)
    camera.focusDistance = mix(Math.min(basketDistance, camera.position.distanceTo(carried)), basketDistance, eased(seconds, 2.3, 2.75))
  },
}

export const photographShot: Shot = {
  name: 'photograph',
  from: atBar(3),
  to: atBar(4),
  prerollSeconds: 1.2,
  light: terraceLight(BASKET_NEST),
  begin(world) {
    const { celeste, terrace } = world
    terrace.setBasket('open')
    layPhotograph(world)
    bendOverBasket(celeste)
    celeste.setBreath(1.2, 15)
  },
  act({ celeste }, seconds) {
    const breath = Math.sin(seconds * 1.7) * 0.0016
    restBesidePhotograph(celeste, mix(0.05, 0, eased(seconds, -0.5, 0.75)) + breath, eased(seconds, 1.1, 3.2), 0.1)
  },
  frame(camera, seconds) {
    move(
      camera,
      { from: [PHOTOGRAPH.x - 0.012, nestY + 0.5, PHOTOGRAPH.z + 0.15], to: [PHOTOGRAPH.x - 0.012, nestY, PHOTOGRAPH.z + 0.002], focalLength: 66, aperture: 0.1 },
      { from: [FACES.x, nestY + 0.25, FACES.z + 0.07], to: [FACES.x, nestY, FACES.z], focalLength: 70, aperture: 0.1 },
      eased(seconds, -0.6, 4.1)
    )
  },
}
