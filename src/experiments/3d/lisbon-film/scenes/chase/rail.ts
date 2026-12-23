import { Vector3 } from 'three'
import type { PathPoint, Performer } from '../../cast/performer'
import { eased, easedOut, mix } from '../../screenplay/easing'
import { look } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import type { Shawl } from '../../shawl/shawl'
import { isMomentOf, WEST } from './directions'
import { sunOnFace } from './faceLight'
import { flightThrough } from './flightThrough'

const AFTERNOON = 14.5
const CAUGHT_ON = new Vector3(-25.08, 1.33, 5.93)
const DOWN_THE_RAIL = new Vector3(-25.08, 0.7, 7)

const towardsTheRail: readonly PathPoint[] = [
  [-20.2, 5.95],
  [-21.9, 5.7],
  [-24.4, 5.5],
]
const STANDS = { x: -24.4, z: 5.5, heading: WEST + 0.2 }
const stillAir = new Vector3(-0.35, 0, 0.2)
const nearFringe = new Vector3()
const towardsTheFringe = new Vector3(-1, -0.22, 0.12)
const TREMBLE = 0.0035
const downAndIn = new Vector3(-0.2, -0.8, -0.55)

function hangOnTheRail(shawl: Shawl) {
  shawl.setWind(1.35, 0.2, 0.45)
  shawl.hangBetween(CAUGHT_ON, DOWN_THE_RAIL)
}

function holdBreath(celeste: Performer) {
  celeste.setBreath(0.1, 11)
  celeste.setWind(stillAir)
  celeste.express({ wonder: 0.35, browLift: 0.45, sorrow: 0.1, mouthOpen: 0.12 }, 0.8)
}

const STIRS_AT = 3
const DARES_AGAIN_AT = 3.75
const softSteps = (seconds: number) => 2.75 * eased(seconds, -1.9, 0.9) + 0.55 * eased(seconds, 0.7, 1.5) + 0.5 * eased(seconds, 1.4, 2.15) + 0.36 * eased(seconds, DARES_AGAIN_AT, 4.3)
const theClothStirs = (seconds: number) => eased(seconds, STIRS_AT - 0.18, STIRS_AT + 0.12) * (1 - eased(seconds, STIRS_AT + 0.2, STIRS_AT + 0.75))

const caught: Shot = {
  name: 'caught',
  from: atBar(12, 3),
  to: atBar(13, 3),
  light: { hour: AFTERNOON },
  prerollSeconds: 1.4,
  begin({ celeste, shawl, crowd }) {
    crowd.gather('afternoon')
    celeste.enter(towardsTheRail[0][0], towardsTheRail[0][1], WEST)
    hangOnTheRail(shawl)
  },
  act({ celeste, shawl }, seconds) {
    celeste.followPath(towardsTheRail, softSteps(seconds))
    celeste.lookAt(CAUGHT_ON, 0.9)
    const stir = theClothStirs(seconds)
    shawl.setWind(1.35 + 3.4 * stir, 0.2 + 1.8 * stir, 0.45 - 1.6 * stir)
    const isFrozen = seconds > STIRS_AT && seconds < DARES_AGAIN_AT
    celeste.setStillness(isFrozen ? 1 : 0.35)
    celeste.setBreath(isFrozen ? 0 : 0.12, 10)
    celeste.setWind(stillAir)
    celeste.lean(isFrozen ? 0.2 : 0.3 * eased(seconds, -0.8, 1), isFrozen ? 0.2 : 0.8)
    celeste.express(isFrozen ? { wonder: 0.7, browLift: 0.6, mouthOpen: 0.05 } : { wonder: 0.25, browLift: 0.2, mouthOpen: 0.12 }, isFrozen ? 0.15 : 0.8)
    celeste.figure.holdHand('left', 0.2, isFrozen ? 1.04 : 0.98, isFrozen ? 0.4 : 0.5, eased(seconds, 0.2, 1.4))
    celeste.setHand('left', 'reach', 0.8, 0.5)
    celeste.figure.holdHand('right', -0.12, 0.96, 0.24, eased(seconds, -0.4, 1))
  },
  frame(camera, seconds) {
    const share = eased(seconds, -0.8, 5)
    look(camera, {
      from: [mix(-23.35, -23.7, share), mix(3.35, 2.95, share), mix(9.7, 9.1, share)],
      to: [mix(-23.5, -24.3, share), mix(0.75, 0.8, share), 5.8],
      focalLength: 32,
      focusDistance: 4.4,
      aperture: 0.35,
    })
  },
}

const fingertips: Shot = {
  name: 'fingertips',
  from: atBar(13, 3),
  to: atBar(14),
  light: { hour: AFTERNOON },
  prerollSeconds: 1.4,
  begin({ celeste, shawl }) {
    celeste.enter(STANDS.x, STANDS.z, STANDS.heading)
    hangOnTheRail(shawl)
  },
  act({ celeste }, seconds) {
    holdBreath(celeste)
    celeste.lookAt(CAUGHT_ON)
    nearFringe.copy(CAUGHT_ON)
    const stillApart = Math.exp(-1.9 * (seconds + 0.45))
    const tremble = TREMBLE * eased(seconds, 0.2, 1) * (Math.sin(seconds * 47) + 0.6 * Math.sin(seconds * 71 + 1))
    nearFringe.x += 0.085 + 0.27 * stillApart
    nearFringe.y += 0.1 * stillApart - 0.03 + tremble
    nearFringe.z += 0.02 + tremble * 0.6
    celeste.reachTo('left', nearFringe, 0.6, 'fingertips')
    celeste.setHand('left', 'flat', 0.7, 0.5)
    celeste.pointFingers('left', towardsTheFringe)
    celeste.turnPalm('left', downAndIn)
  },
  frame(camera, seconds) {
    const share = eased(seconds, -0.5, 2.4)
    look(camera, {
      from: [CAUGHT_ON.x - 0.46, CAUGHT_ON.y + 0.13, CAUGHT_ON.z + 1.16],
      to: [CAUGHT_ON.x + mix(0.09, 0.05, share), CAUGHT_ON.y - 0.06, CAUGHT_ON.z],
      focalLength: 100,
      aperture: 0.35,
    })
  },
}

const LEAPS_AT = 0.04
const pastHerFace = flightThrough([
  [LEAPS_AT, -25, 1.15, 6],
  [0.32, -24.35, 1.6, 6.1],
  [0.55, -24.5, 1.9, 6.15],
  [0.85, -25.6, 2.6, 6.05],
  [1.8, -29, 4.6, 5.6],
])
const SHUTS_HER_EYES_AT = 0.32
const OPENS_HER_EYES_AT = 0.76
const SHAKES_HER_HEAD_AT = 1.1
const whatIsLeft = new Vector3()
const turnedAside = new Vector3(-25.6, 1.1, 4.2)
const startledWind = new Vector3(-2, 0.6, 0.4)
const startledLight = sunOnFace(AFTERNOON, { key: 1.3, fill: 0.6, rim: 1.6 })

const gust: Shot = {
  name: 'gust',
  from: atBar(14),
  to: atBar(14, 3),
  light: startledLight.plan,
  prerollSeconds: 1.4,
  begin({ celeste, shawl }) {
    celeste.enter(STANDS.x, STANDS.z, STANDS.heading)
    hangOnTheRail(shawl)
  },
  act({ celeste, shawl }, seconds, frameTime) {
    if (seconds < LEAPS_AT) {
      holdBreath(celeste)
      celeste.lookAt(CAUGHT_ON)
    }
    if (isMomentOf(LEAPS_AT, seconds, frameTime)) shawl.flyAlong(pastHerFace)
    celeste.reachTo('left', seconds < 0.3 ? nearFringe.set(CAUGHT_ON.x + 0.085, CAUGHT_ON.y - 0.03, CAUGHT_ON.z + 0.02) : null, 0.45, 'fingertips')
    celeste.setHand('left', seconds < 0.3 ? 'reach' : 'open')
    if (seconds < LEAPS_AT) return
    const flinch = eased(seconds, 0.14, 0.34) * (1 - eased(seconds, 0.62, 1.15))
    celeste.stepTo(STANDS.x + flinch * 0.06, STANDS.z - flinch * 0.03, STANDS.heading)
    const areEyesShut = seconds > SHUTS_HER_EYES_AT && seconds < OPENS_HER_EYES_AT
    celeste.closeEyes(areEyesShut ? 1 : 0, areEyesShut ? 0.1 : 0.28)
    celeste.setWind(startledWind)
    celeste.setBreath(seconds < 0.9 ? 0.9 : 0.25, 20)
    if (seconds < SHUTS_HER_EYES_AT) celeste.express({ wonder: 1, browLift: 0.9, sorrow: 0, mouthOpen: 0.5 }, 0.1)
    else if (areEyesShut) celeste.express({ wonder: 0, browLift: 0, sorrow: 0.5, mouthOpen: 0.05 }, 0.14)
    else if (seconds < SHAKES_HER_HEAD_AT) celeste.express({ wonder: 0.7, browLift: 0.1, sorrow: 0, mouthOpen: 0.25 }, 0.3)
    else celeste.express({ wonder: 0.3, browLift: 0.65, sorrow: 0.12, mouthOpen: 0.12 }, 0.45)
    const isRecoiling = seconds < OPENS_HER_EYES_AT
    celeste.tiltHead(isRecoiling ? -0.08 : 0.08, isRecoiling ? 0.25 : 0.9)
    celeste.lean(isRecoiling ? -0.07 : 0.05, isRecoiling ? 0.25 : 0.9)
    if (seconds > SHUTS_HER_EYES_AT && seconds < OPENS_HER_EYES_AT - 0.06) celeste.lookAt(turnedAside, 0.8)
    else if (seconds > SHUTS_HER_EYES_AT) {
      shawl.middle(whatIsLeft).z += Math.sin(eased(seconds, SHAKES_HER_HEAD_AT, 1.9) * Math.PI * 2) * 1.1
      celeste.lookAt(whatIsLeft, 0.45)
    }
  },
  frame(camera, seconds, { celeste }) {
    const { x, y, z } = celeste.figure
    look(camera, {
      from: [x - 1.62, y + 1.5, z + 1.62],
      to: [x - 0.14, y + mix(1.44, 1.47, easedOut(seconds, 0.4, 1.8)), z + 0.02],
      focalLength: 85,
      aperture: 0.45,
      focusDistance: 2.2,
    })
    startledLight.follow(celeste, camera)
  },
}

export const railShots = [caught, fingertips, gust]
