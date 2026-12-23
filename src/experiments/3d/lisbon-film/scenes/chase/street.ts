import { Vector3 } from 'three'
import { streetHeight, trackZ } from '../../../alfama-tram/terrain'
import type { PathPoint, Performer } from '../../cast/performer'
import { eased, mix } from '../../screenplay/easing'
import { look } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { leanIntoTheHurry, watchShawl, WEST } from './directions'
import { flightThrough } from './flightThrough'

const HURRY = 1.6
const BESIDE_THE_HOUSES = -2.85
const pavementAlong = (from: number, to: number, stops: number): PathPoint[] =>
  Array.from({ length: stops + 1 }, (_, stop) => {
    const x = mix(from, to, stop / stops)
    return [x, trackZ(x) + BESIDE_THE_HOUSES]
  })

const pastTheTiles = pavementAlong(7, -4, 16)
const doorstepAt = (seconds: number) => 5 - seconds * HURRY
const streetSpot = (seconds: number, ahead: number, height: number) => {
  const x = doorstepAt(seconds) - ahead
  return [seconds, x, streetHeight(x) + height, trackZ(x) - 2.15] as const
}
const justOutOfReach = flightThrough([
  streetSpot(-1.2, 2.3, 2.3),
  streetSpot(-0.3, 2.15, 2.2),
  streetSpot(0.5, 1.95, 2.05),
  streetSpot(1.1, 1.75, 1.9),
  streetSpot(1.5, 1.85, 2),
  streetSpot(1.9, 2.35, 2.4),
  streetSpot(2.5, 2.5, 2.35),
  streetSpot(3.3, 2.3, 2),
  streetSpot(4, 2.45, 2.25),
  streetSpot(4.8, 3, 2.8),
])
const streetWind = new Vector3(-0.8, 0.2, 0.3)
const LUNGES_AT = 0.85
const CLOSES_ON_AIR = 1.5
const PULLS_BACK_AT = 1.85

function snatchAtTheFringe(celeste: Performer, seconds: number) {
  const isLunging = seconds > LUNGES_AT && seconds < PULLS_BACK_AT
  celeste.lean(isLunging ? 0.16 : 0.03, isLunging ? 0.45 : 0.6)
  if (isLunging) celeste.figure.holdHand('left', 0.16, mix(1.2, 1.17, eased(seconds, LUNGES_AT, CLOSES_ON_AIR)), 0.74)
  if (seconds < LUNGES_AT || seconds > PULLS_BACK_AT + 0.4) celeste.setHand('left', 'relaxed')
  else if (seconds < CLOSES_ON_AIR) celeste.setHand('left', 'reach', 1, 0.3)
  else celeste.setHand('left', 'grip', 1, 0.13)
}

const terraceSteps: Shot = {
  name: 'terraceSteps',
  from: atBar(10, 2),
  to: atBar(11, 3),
  light: { hour: 11.5 },
  prerollSeconds: 1.2,
  begin({ celeste, shawl, crowd }) {
    crowd.gather('afternoon')
    celeste.enter(pastTheTiles[0][0], pastTheTiles[0][1], WEST)
    shawl.setFlight({ roll: 0.75, rollSwing: 0.25, billow: 0.9 })
    shawl.flyAlong(justOutOfReach)
  },
  act({ celeste, shawl }, seconds) {
    const x = doorstepAt(seconds)
    celeste.followPath(pastTheTiles, (pastTheTiles[0][0] - x) * 1.025)
    leanIntoTheHurry(celeste)
    celeste.setWind(streetWind)
    celeste.setBreath(0.7, 32)
    if (seconds < CLOSES_ON_AIR) celeste.express({ wonder: 0.3, browLift: 0.4, sorrow: 0, mouthOpen: 0.2 })
    else celeste.express({ wonder: 0.1, browLift: 0.25, sorrow: 0.35, mouthOpen: 0.25 }, 0.3)
    watchShawl(celeste, shawl, 0.6)
    snatchAtTheFringe(celeste, seconds)
  },
  frame(camera, seconds) {
    const x = doorstepAt(seconds) - mix(0.95, 1.2, eased(seconds, 0, 4.5))
    look(camera, {
      from: [x, streetHeight(x) + 1.35, trackZ(x) + 4.75],
      to: [x, streetHeight(x) + 1.24, trackZ(x) - 2.85],
      focalLength: 56,
      aperture: 0.35,
    })
  },
}

const betweenTheSheets = flightThrough([
  [-0.8, -4.2, 8.4, -5.2],
  [0, -4.6, 7.8, -4.4],
  [0.7, -5.2, 7.2, -3.3],
  [1.3, -5.1, 6.4, -2.4],
  [1.9, -5.6, 5.75, -1.6],
  [2.5, -6.2, 5.3, -0.8],
  [3.1, -7, 5, -0.4],
  [3.8, -7.9, 5, 0],
])
const acrossTheAlley: readonly PathPoint[] = [
  [-1.2, -1.95],
  [-4.4, -1.45],
  [-7.6, -1],
]
const ALLEY_PACE = 1.25

const laundryAlley: Shot = {
  name: 'laundryAlley',
  from: atBar(11, 3),
  to: atBar(12, 3),
  light: { hour: 13 },
  prerollSeconds: 0.8,
  begin({ celeste, shawl, crowd }) {
    crowd.gather('afternoon')
    celeste.enter(acrossTheAlley[0][0], acrossTheAlley[0][1], WEST)
    shawl.setFlight({ roll: 0.6, rollSwing: 0.8, billow: 1.2 })
    shawl.flyAlong(betweenTheSheets)
  },
  act({ celeste, shawl }, seconds) {
    celeste.followPath(acrossTheAlley, (seconds + 0.8) * ALLEY_PACE)
    leanIntoTheHurry(celeste, 1.4)
    celeste.setWind(streetWind)
    celeste.setBreath(0.65, 27)
    celeste.express({ wonder: 0.4, browLift: 0.4, mouthOpen: 0.25 })
    watchShawl(celeste, shawl, 0.65)
  },
  frame(camera, seconds) {
    const share = eased(seconds, 0.1, 3.9)
    look(camera, {
      from: [mix(-7.2, -7.5, share), 2.9, 3.6],
      to: [mix(-4.5, -4.9, share), mix(4.25, 4, share), -2],
      focalLength: 24,
      focusDistance: 6,
      aperture: 0.1,
    })
  },
}

export const streetShots = [terraceSteps, laundryAlley]
