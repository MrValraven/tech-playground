import { Vector3 } from 'three'
import { TERRACE_LEVEL } from '../../../alfama-tram/terrain'
import type { Performer, Side } from '../../cast/performer'
import { eased, shareOf } from '../../screenplay/easing'
import { look, move } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import type { FilmWorld } from '../../stage/filmWorld'
import { layHandInHers, offerHand, PALMS_MEET } from './clasp'
import { givingWearer, wrappedWearer } from './hands'
import type { Mark } from './stage'
import { beside, eveningLight, focusOnEyes, lampsOn, LANTERN_GLOW, WARM_AIR } from './stage'

const WRAPPED: Mark = { x: 17.05, z: 5.55, heading: 0.34 }
const BEHIND: Mark = { x: 16.76, z: 5.0, heading: 0.42 }
const DRAPING = { from: -0.95, to: 1.25 }
const CLOTH_ON_SHOULDERS = 0.5
const HAND_RISES = 0.55
const CELESTE_FACE = new Vector3(WRAPPED.x + 0.04, TERRACE_LEVEL + 1.42, WRAPPED.z + 0.1)
const EYES_CLOSE = 1.0
const BREATHES_OUT = 1.3
const TURNS_TO_HER = 1.95
const EYES_OPEN = 2.55
const SHAWL_THICKNESS = { left: 0.047, right: 0.038 }
const HAND_ON_CLOTH = 0.022
const ACROSS_THE_HEART = new Vector3(Math.cos(WRAPPED.heading), 0.45, -Math.sin(WRAPPED.heading))
const CLOTH_BELOW = beside(WRAPPED, 0.05, 0.95, 0.7, new Vector3())
const OVER_HER_SHOULDER = beside(WRAPPED, -1, 1.38, 0.3, new Vector3())
const HANDS: readonly Side[] = ['left', 'right']

const GIVER: Mark = { x: 16.62, z: 5.1, heading: Math.PI / 2 - 0.35 }
const TAKER: Mark = { x: 17.46, z: 5.18, heading: -Math.PI / 2 + 0.3 }
const LEAVING = 3.05

const subject = new Vector3()
const spot = new Vector3()
const aim = new Vector3()

function layOnShoulders({ celeste, graca, shawl }: FilmWorld, seconds: number) {
  shawl.drapeOnto(wrappedWearer.of(celeste), shareOf(seconds, DRAPING.from, DRAPING.to))
  for (const side of HANDS) {
    if (seconds < CLOTH_ON_SHOULDERS) {
      graca.setHand(side, 'pinch', 0.85, 0.3)
      graca.reachTo(side, shawl.drapeHold(side, spot), 0.3, 'grasp')
      continue
    }
    celeste.surface(side === 'left' ? 'leftShoulder' : 'rightShoulder', spot, aim, SHAWL_THICKNESS[side])
    graca.setHand(side, 'rest', 1, 0.6)
    graca.reachTo(side, spot, 0.8, 'palm', aim)
  }
}

function feelTheCloth(celeste: Performer, seconds: number) {
  const isTurning = seconds > TURNS_TO_HER
  celeste.lookAt(isTurning ? OVER_HER_SHOULDER : CLOTH_BELOW, isTurning ? 0.85 : 0.55)
  if (seconds > HAND_RISES) {
    celeste.surface('heart', spot, aim, HAND_ON_CLOTH)
    celeste.pointFingers('right', ACROSS_THE_HEART)
    celeste.setHand('right', 'rest', 1, 0.7)
    celeste.reachTo('right', spot, 1, 'palm', aim)
  }
  if (seconds > EYES_CLOSE) celeste.closeEyes(seconds < EYES_OPEN ? 1 : 0.2, 0.5)
  if (seconds > BREATHES_OUT) celeste.lean(0.06, 1)
  if (isTurning) {
    celeste.tiltHead(-0.2, 1)
    celeste.express({ wonder: 0, browLift: 0.05, mouthOpen: 0, smile: 0.5 }, 0.95)
  } else if (seconds > BREATHES_OUT) celeste.express({ wonder: 0, browLift: 0.06, mouthOpen: 0.14, smile: 0.08 }, 0.45)
}

function watchTenderly(graca: Performer, seconds: number) {
  graca.lookAt(CELESTE_FACE, 0.85)
  graca.lean(0.05, 1)
  if (seconds < BREATHES_OUT) return
  graca.tiltHead(0.12, 1.2)
  graca.closeEyes(0.14, 0.9)
  graca.express({ smile: 0.56, browLift: 0.12 }, 1.2)
}

export const togetherShots: Shot[] = [
  {
    name: 'aroundShoulders',
    from: atBar(26),
    to: atBar(27),
    prerollSeconds: 1.2,
    light: eveningLight(20.9, ({ celeste }) => lampsOn(celeste.eyes(subject), { key: 1.9, fill: 1.05, rim: 1.4, reach: 2.1, fillFrom: [-1.7, 0.25, 1.9], fillColor: LANTERN_GLOW })),
    begin({ celeste, graca, shawl }) {
      celeste.enter(WRAPPED.x, WRAPPED.z, WRAPPED.heading)
      graca.enter(BEHIND.x, BEHIND.z, BEHIND.heading)
      graca.setHasCap(false)
      celeste.express({ wonder: 0.12, smile: 0.06 }, 0.01)
      celeste.setBreath(1, 12)
      graca.express({ smile: 0.32 }, 0.01)
      shawl.drapeOnto(wrappedWearer.of(celeste), 0)
    },
    act(world, seconds) {
      const { celeste, graca } = world
      layOnShoulders(world, seconds)
      feelTheCloth(celeste, seconds)
      watchTenderly(graca, seconds)
    },
    frame(camera, seconds, { celeste }) {
      move(
        camera,
        { from: [16.34, 7.58, 8.2], to: [17.04, 7.31, 5.4], focalLength: 64, aperture: 0.24 },
        { from: [16.38, 7.57, 7.95], to: [17.06, 7.32, 5.4], focalLength: 66, aperture: 0.24 },
        eased(seconds, -0.8, 4.2)
      )
      focusOnEyes(camera, celeste)
    },
  },
  {
    name: 'offeredHand',
    from: atBar(27),
    to: atBar(28),
    prerollSeconds: 1.2,
    light: eveningLight(20.9, () => lampsOn(PALMS_MEET, { key: 1.9, fill: 0.7, rim: 1.1, fillFrom: [-0.5, 0.7, 2.3], fillColor: WARM_AIR })),
    begin({ celeste, graca, shawl }) {
      celeste.enter(TAKER.x, TAKER.z, TAKER.heading)
      graca.enter(GIVER.x, GIVER.z, GIVER.heading)
      graca.setHasCap(false)
      shawl.wearOn(givingWearer.of(celeste))
    },
    act({ celeste, graca }, seconds) {
      givingWearer.follow(celeste)
      const leaving = eased(seconds, LEAVING, LEAVING + 1.6)
      const away = -0.3 * leaving
      graca.stepTo(GIVER.x + away, GIVER.z, GIVER.heading - leaving * 0.3)
      celeste.stepTo(TAKER.x + away, TAKER.z, TAKER.heading)
      spot.copy(PALMS_MEET)
      spot.x += away
      spot.y += eased(seconds, LEAVING, LEAVING + 0.45) * 0.014
      offerHand(graca, spot, seconds)
      layHandInHers(celeste, spot, seconds)
    },
    frame(camera) {
      look(camera, { from: [16.76, 7.62, 7.05], to: [17.04, 7.01, 5.34], focalLength: 132, aperture: 0.36 })
    },
  },
]
