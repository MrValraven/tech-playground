import { Vector3 } from 'three'
import type { PathPoint } from '../../cast/performer'
import { turnedHeading, walkedDistance } from '../../cast/performer'
import { eased, easedOut, mix } from '../../screenplay/easing'
import { look } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { LINE } from '../../set/terrace'
import { isMomentOf, leanIntoTheHurry, NORTH, watchShawl, WEST } from './directions'
import { flightThrough } from './flightThrough'

const MORNING_LIGHT = { hour: 10 }

const LAST_PEG_GIVES = 0.34
const awayFromTheLine = flightThrough([
  [LAST_PEG_GIVES, 10.3, 7.3, 6.25],
  [0.8, 9.75, 7.6, 6],
  [1.4, 8.7, 8.1, 5.5],
  [2.2, 6.3, 9, 4.2],
])
const loosePeg = LINE.right.clone()
const LOST_CORNER = new Vector3(10.72, 7.62, 6.02)
const EMPTY_HANDED = new Vector3(10.42, 7.12, 6.1)
const reachedFor = new Vector3()
const suddenWind = new Vector3(-2.4, 0.3, 0.2)

const shawlTakesOff: Shot = {
  name: 'shawlTakesOff',
  from: atBar(9),
  to: atBar(9, 3),
  light: MORNING_LIGHT,
  prerollSeconds: 1,
  begin({ celeste, shawl, terrace }) {
    celeste.enter(11.5, 5.78, NORTH + 0.9)
    shawl.hangBetween(LINE.left, LINE.right)
    shawl.setWind(-3.4, 0.4, 0.5)
    terrace.slipPeg('right', 0.92)
  },
  act({ celeste, shawl, terrace }, seconds, frameTime) {
    celeste.setWind(suddenWind)
    if (isMomentOf(0.01, seconds, frameTime)) {
      terrace.slipPeg('right', 1)
      shawl.release('right')
      shawl.setWind(-7, 1.6, 0.8)
    }
    if (isMomentOf(LAST_PEG_GIVES, seconds, frameTime)) {
      terrace.slipPeg('left', 1)
      shawl.flyAlong(awayFromTheLine)
    }
    const stride = eased(seconds, 0.35, 1.15)
    celeste.stepTo(mix(11.5, 11.02, stride), mix(5.78, 5.84, stride), turnedHeading(NORTH + 0.9, NORTH + 1.75, eased(seconds, 0.1, 0.7)))
    if (seconds < 0.08) celeste.lookAt(loosePeg)
    else watchShawl(celeste, shawl)
    if (seconds < 0.1) return
    celeste.express({ wonder: 0.55, browLift: 0.7, mouthOpen: 0.32 }, 0.25)
    celeste.setBreath(0.5, 18)
    if (seconds < 0.2) return
    reachedFor.lerpVectors(LOST_CORNER, EMPTY_HANDED, eased(seconds, 0.8, 2))
    celeste.reachTo('left', reachedFor, 0.42, 'fingertips')
    celeste.setHand('left', seconds < 0.62 ? 'reach' : 'grip', seconds < 0.62 ? 1 : 0.75, seconds < 0.62 ? 0.25 : 0.16)
  },
  frame(camera, seconds) {
    const share = eased(seconds, 0.05, 2.4)
    look(camera, {
      from: [mix(11.35, 10.9, share), 7.86, mix(9.9, 10, share)],
      to: [mix(10.72, 10.12, share), mix(7.46, 7.6, share), 6],
      focalLength: 47,
      focusDistance: 4.25,
      aperture: 0.4,
    })
  },
}

const overTheRoofs = flightThrough([
  [-1, 10.6, 8, 4.6],
  [0, 9, 8.2, 2.9],
  [0.5, 8.6, 8.2, 2.05],
  [1, 8.35, 7.65, 1.35],
  [1.5, 7.9, 7.45, 0.75],
  [2.1, 7.1, 7, 0.35],
  [2.8, 6.1, 6.55, 0.15],
  [3.4, 4.8, 6.1, 0],
])
const alongTheRail: readonly PathPoint[] = [
  [12, 5.2],
  [10.7, 4.75],
  [10.05, 4.1],
  [10.02, 2.95],
]
const RAIL = { x: 9.64, top: 7.03, firstHold: 3.9, corner: 2.62 }
const cornerHold = new Vector3(9.74, RAIL.top, 2.44)
const OVER_THE_CORNER = new Vector3(-0.38, 0.4, -0.22)
const beyondTheCorner = new Vector3()
const CLOSES_ON_AIR = 1.42
const LETS_THE_ARM_FALL = 1.75

const overTheStreet: Shot = {
  name: 'overTheStreet',
  from: atBar(9, 3),
  to: atBar(10, 2),
  light: MORNING_LIGHT,
  prerollSeconds: 1,
  begin({ celeste, shawl, terrace }) {
    celeste.enter(alongTheRail[0][0], alongTheRail[0][1], WEST - 0.2)
    shawl.setFlight({ pitch: 0.2, roll: 0.95, rollSwing: 0.6, billow: 1.8, spread: 0.84 })
    shawl.flyAlong(overTheRoofs)
    terrace.slipPeg('left', 1)
    terrace.dropPeg('right')
  },
  act({ celeste, shawl }, seconds) {
    celeste.followPath(alongTheRail, walkedDistance(seconds + 1, 1.75, 3.44, 0.3, 0.45))
    leanIntoTheHurry(celeste, 1 - eased(seconds, 0.9, 1.5))
    celeste.lean(seconds > 0.9 && seconds < LETS_THE_ARM_FALL + 0.2 ? 0.14 : 0, 0.4)
    celeste.setBreath(0.6, 24)
    celeste.setWind(suddenWind)
    if (seconds < LETS_THE_ARM_FALL) celeste.express({ wonder: 0.5, browLift: 0.5, mouthOpen: 0.25 })
    else celeste.express({ wonder: 0.1, sorrow: 0.4, browLift: 0.4, mouthOpen: 0.15 }, 0.5)
    watchShawl(celeste, shawl)
    if (seconds > 0.1) {
      celeste.figure.holdHandAt('left', RAIL.x, RAIL.top + 0.02, Math.min(RAIL.firstHold, Math.max(RAIL.corner, celeste.figure.z - 0.3)))
      celeste.setHand('left', 'cup')
    }
    if (seconds < 0.95) return
    if (seconds < LETS_THE_ARM_FALL) {
      celeste.shoulder('right', beyondTheCorner).add(OVER_THE_CORNER)
      celeste.reachTo('right', beyondTheCorner, 0.4)
      celeste.setHand('right', seconds < CLOSES_ON_AIR ? 'open' : 'grip', 1, 0.14)
      return
    }
    celeste.reachTo('right', cornerHold, 0.5, 'palm')
    celeste.setHand('right', 'cup')
  },
  frame(camera, seconds) {
    const share = eased(seconds, -0.6, 3)
    look(camera, {
      from: [mix(2.4, 2.7, share), 4.5, mix(-0.35, -0.4, share)],
      to: [9.2, mix(7.4, 7.3, easedOut(seconds, 0, 2.7)), mix(2.5, 1.75, share)],
      focalLength: 50,
      focusDistance: 7.8,
      aperture: 0.1,
    })
  },
}

export const terraceShots = [shawlTakesOff, overTheStreet]
