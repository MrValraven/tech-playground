import { Vector3 } from 'three'
import { TERRACE_LEVEL } from '../../../alfama-tram/terrain'
import { turnedHeading, walkedDistance } from '../../cast/performer'
import type { PathPoint, Performer } from '../../cast/performer'
import { eased, mix, shareOf } from '../../screenplay/easing'
import { look, move } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import type { FilmWorld } from '../../stage/filmWorld'
import { carriedAcrossPalms, carryOnPalms } from './hands'
import { beside, CELESTE_EYE_HEIGHT, CELESTE_MARK, eveningLight, eyesAbove, focusOnEyes, GRACA_EYE_HEIGHT, GRACA_MARK, lampsOn, PRINT_REST, SEAT } from './stage'

const RISING = { from: 1.25, seconds: 1.5 }
const OFFERED = { height: 1.06, forward: 0.42, apart: 0.1 }
const KEPT_CLOSE = { height: 1.17, forward: 0.21, apart: 0.09 }
const LOOKS_UP_AT = 3.85
const RECOGNISES_AT = 0.5
const SOFTENS_AT = 1.05
const DARES_AT = 0.4
const SOFTNESS = 0.75

const GRACA_EYES = eyesAbove(GRACA_MARK, GRACA_EYE_HEIGHT)
const CELESTE_EYES = eyesAbove(CELESTE_MARK, CELESTE_EYE_HEIGHT)
const SHAWL_SPOT = new Vector3(GRACA_MARK.x + 0.42, TERRACE_LEVEL + 1.08, GRACA_MARK.z + 0.1)

const WALKS_IN = { startsAt: -1.2, pace: 0.8, distance: 1.2 }
const LAST_STEPS: readonly PathPoint[] = [
  [GRACA_MARK.x - Math.sin(GRACA_MARK.heading) * WALKS_IN.distance, GRACA_MARK.z - Math.cos(GRACA_MARK.heading) * WALKS_IN.distance],
  [GRACA_MARK.x, GRACA_MARK.z],
]
const HANDS_LIFT = { from: 1.6, to: 3 }

const subject = new Vector3()
const spot = new Vector3()
const inward = new Vector3(1, 0.1, 0)

function standWithShawl({ graca, shawl }: FilmWorld) {
  graca.enter(GRACA_MARK.x, GRACA_MARK.z, GRACA_MARK.heading)
  graca.setHasCap(false)
  graca.setBreath(0.6, 13)
  shawl.holdByHands(carriedAcrossPalms(graca))
  shawl.setUnfolding(SOFTNESS)
}

function layPrintFaceDown({ photograph }: FilmWorld) {
  photograph.layOn(PRINT_REST.x, PRINT_REST.height, PRINT_REST.z, PRINT_REST.turn)
  photograph.turnFace(1)
}

function getUp(celeste: Performer, seconds: number) {
  if (seconds < RISING.from) return
  if (seconds < RISING.from + RISING.seconds + 0.05) {
    celeste.rise(RISING.seconds)
    return
  }
  const forward = 0.39 * 0.96 * celeste.physique.scale
  const share = eased(seconds, RISING.from + RISING.seconds, RISING.from + RISING.seconds + 0.95)
  const riseX = SEAT.x + Math.sin(SEAT.heading) * forward
  const riseZ = SEAT.z + Math.cos(SEAT.heading) * forward
  celeste.stepTo(mix(riseX, CELESTE_MARK.x, share), mix(riseZ, CELESTE_MARK.z, share), turnedHeading(SEAT.heading, CELESTE_MARK.heading, share))
}

function reachForTheShawl(celeste: Performer, seconds: number) {
  if (seconds < HANDS_LIFT.from) return
  const lifted = eased(seconds, HANDS_LIFT.from, HANDS_LIFT.to)
  const longing = eased(seconds, 2.7, 3.9)
  celeste.setHand('right', 'cup', 0.5, 0.6)
  celeste.turnPalm('right', inward)
  celeste.reachTo('right', beside(celeste.figure, -0.02, mix(0.66, 1, lifted), mix(0.34, 0.2, lifted), spot), 0.7, 'palm')
  celeste.setHand('left', 'reach', 0.7, 0.8)
  celeste.reachTo('left', beside(celeste.figure, mix(0.09, 0.04, longing), mix(0.66, 1.02, lifted), mix(mix(0.34, 0.25, lifted), 0.4, longing), spot), 0.7, 'palm')
}

function standFacingGraca({ celeste }: FilmWorld) {
  celeste.enter(CELESTE_MARK.x, CELESTE_MARK.z, CELESTE_MARK.heading)
  celeste.setBreath(0.9, 15)
}

export const givingShots: Shot[] = [
  {
    name: 'returned',
    from: atBar(24),
    to: atBar(25),
    prerollSeconds: 1.2,
    light: eveningLight(20.8, () => lampsOn(subject.set(17.35, TERRACE_LEVEL + 1.25, 4.9), { key: 1.7, fill: 0.7, rim: 1.2, reach: 1.7 })),
    begin(world) {
      standWithShawl(world)
      world.graca.enter(LAST_STEPS[0][0], LAST_STEPS[0][1], GRACA_MARK.heading)
      layPrintFaceDown(world)
      world.celeste.sitOn(SEAT.x, SEAT.height, SEAT.z, SEAT.heading)
      world.celeste.setBreath(0.8, 14)
    },
    act({ celeste, graca }, seconds) {
      const share = eased(seconds, 0.55, 1.65)
      graca.followPath(LAST_STEPS, walkedDistance(seconds - WALKS_IN.startsAt, WALKS_IN.pace, WALKS_IN.distance, 0.05, 0.45))
      carryOnPalms(
        graca,
        graca.figure,
        { height: mix(KEPT_CLOSE.height, OFFERED.height, share), forward: mix(KEPT_CLOSE.forward, OFFERED.forward, share), apart: OFFERED.apart },
        0.4
      )
      graca.lookAt(CELESTE_EYES, 0.6)
      celeste.lookAt(seconds < LOOKS_UP_AT ? SHAWL_SPOT : GRACA_EYES, 0.8)
      celeste.express(seconds < LOOKS_UP_AT ? { wonder: 0.35, browLift: 0.1 } : { wonder: 0.15, browLift: 0.05 }, 0.8)
      celeste.tiltHead(seconds < RISING.from ? 0.08 : 0, 0.8)
      celeste.lean(seconds > RISING.from - 0.45 && seconds < RISING.from + 0.9 ? 0.09 : 0.03, 0.7)
      graca.tiltHead(-0.07, 1)
      graca.lean(share * 0.05, 0.6)
      getUp(celeste, seconds)
      reachForTheShawl(celeste, seconds)
    },
    frame(camera, seconds, { celeste }) {
      move(
        camera,
        { from: [16.5, 7.72, 8.8], to: [17.5, 7.12, 4.9], focalLength: 52, aperture: 0.35 },
        { from: [16.52, 7.68, 8.55], to: [17.5, 7.16, 4.9], focalLength: 52, aperture: 0.35 },
        eased(seconds, -0.8, 4.6)
      )
      focusOnEyes(camera, celeste)
    },
  },
  {
    name: 'celesteSees',
    from: atBar(25),
    to: atBar(25, 3),
    prerollSeconds: 1.2,
    light: eveningLight(20.8, ({ celeste }) => lampsOn(celeste.eyes(subject), { key: 1.9, fill: 0.75, rim: 1.4, keyFrom: [-1.5, 0.85, 0] })),
    begin(world) {
      standFacingGraca(world)
      world.celeste.express({ wonder: 0.15, browLift: 0.05 }, 0.01)
    },
    act({ celeste }, seconds) {
      celeste.lookAt(GRACA_EYES, 0.75)
      if (seconds < RECOGNISES_AT) {
        celeste.lean(-0.03, 0.8)
        celeste.express({ wonder: 0.25, browLift: 0, mouthOpen: 0.1 }, 0.5)
      } else if (seconds < SOFTENS_AT) {
        celeste.express({ wonder: 0.62, browLift: 0.22, mouthOpen: 0.13 }, 0.35)
      } else {
        celeste.lean(0.04, 1)
        celeste.tiltHead(0.13, 0.9)
        celeste.closeEyes(0.14, 0.7)
        celeste.express({ wonder: 0.08, browLift: 0.1, mouthOpen: 0.02, smile: 0.46, sorrow: 0.12 }, 0.75)
      }
    },
    frame(camera, seconds, { celeste }) {
      const { x, z } = CELESTE_MARK
      look(camera, { from: [x - 1.8, CELESTE_EYE_HEIGHT + 0.02, z + 1.6 - shareOf(seconds, 0, 2.1) * 0.07], to: [x - 0.13, CELESTE_EYE_HEIGHT - 0.03, z], focalLength: 80, aperture: 0.5 })
      focusOnEyes(camera, celeste)
    },
  },
  {
    name: 'gracaSmiles',
    from: atBar(25, 3),
    to: atBar(26),
    prerollSeconds: 1.2,
    light: eveningLight(20.8, ({ graca }) => lampsOn(graca.eyes(subject), { key: 3, fill: 1.5, rim: 1.8, keyFrom: [1.5, 0.85, 0] })),
    begin(world) {
      standWithShawl(world)
      world.graca.express({ browLift: 0.05, smile: 0.16 }, 0.01)
      world.graca.tiltHead(0.05, 0.01)
    },
    act({ graca }, seconds) {
      carryOnPalms(graca, GRACA_MARK, OFFERED, 0.4)
      const isShy = seconds < DARES_AT
      graca.lookAt(isShy ? SHAWL_SPOT : CELESTE_EYES, isShy ? 0.4 : 0.6)
      graca.tiltHead(isShy ? -0.08 : -0.15, 0.8)
      if (isShy) return
      graca.express({ smile: seconds < DARES_AT + 0.45 ? 0.3 : 0.56, browLift: 0.12 }, 0.6)
      if (seconds > DARES_AT + 0.45) graca.closeEyes(0.16, 0.5)
    },
    frame(camera, seconds, { graca }) {
      const { x, z } = GRACA_MARK
      look(camera, { from: [x + 1.8, GRACA_EYE_HEIGHT - 0.03, z + 1.6 - shareOf(seconds, 0, 1.9) * 0.07], to: [x + 0.13, GRACA_EYE_HEIGHT - 0.02, z], focalLength: 78, aperture: 0.5 })
      focusOnEyes(camera, graca)
    },
  },
]
