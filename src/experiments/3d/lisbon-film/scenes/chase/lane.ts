import { Matrix4, Vector3 } from 'three'
import { FRONT_LANE } from '../../../alfama-tram/terrain'
import type { PathPoint, Performer } from '../../cast/performer'
import { walkedDistance } from '../../cast/performer'
import { eased, mix } from '../../screenplay/easing'
import { look } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { leanIntoTheHurry, SOUTH, watchShawl, WEST } from './directions'
import { sunOnFace } from './faceLight'
import { flightThrough } from './flightThrough'

const downhillWind = new Vector3(-0.9, 0.2, 0.7)
const HAND_RAIL_X = -25.12
const handRailTop = (z: number) => 1.515 - (z - 5.9) * 0.724
const DESCENT = 0.72
const descendedTo = (seconds: number) => 6.75 + seconds * DESCENT
const HER_SIDE = -24.8
const handHold = new Vector3()

const downTheSteps = flightThrough([
  [-1, -24.6, 2.2, 5.2],
  [0, -24.05, 1.75, 6.6],
  [0.8, -23.8, 1.05, 8],
  [1.5, -23.6, 0, 9.1],
  [2.1, -23.55, -0.85, 10.1],
  [2.6, -23.75, -1.1, 11.1],
  [3, -24.05, -1, 12.2],
  [3.6, -24.8, -0.3, 14.2],
])

const westSteps: Shot = {
  name: 'westSteps',
  from: atBar(14, 3),
  to: atBar(15, 3),
  light: { hour: 15.5 },
  prerollSeconds: 1,
  begin({ celeste, shawl }) {
    celeste.enter(HER_SIDE, descendedTo(-1), SOUTH)
    celeste.figure.footing = 'walking'
    shawl.setFlight({ roll: 0.6, rollSwing: 0.7, billow: 1.5 })
    shawl.flyAlong(downTheSteps)
  },
  act({ celeste, shawl }, seconds) {
    const z = descendedTo(seconds)
    celeste.stepTo(HER_SIDE, z, SOUTH)
    celeste.setWind(downhillWind)
    celeste.setBreath(0.75, 30)
    celeste.express({ wonder: 0.15, browLift: 0.3, sorrow: 0.3, mouthOpen: 0.25 })
    watchShawl(celeste, shawl, 0.6)
    const heldAt = Math.max(6.5, z + 0.42)
    celeste.reachTo('right', handHold.set(HAND_RAIL_X, handRailTop(heldAt), heldAt), 0.4, 'palm')
    celeste.setHand('right', 'cup')
  },
  frame(camera, seconds) {
    const share = eased(seconds, -0.8, 4.2)
    look(camera, {
      from: [mix(-23.85, -24, share), mix(-2.45, -2.6, share), mix(13, 12.7, share)],
      to: [mix(-24.15, -24.3, share), mix(-0.15, -0.65, share), 8],
      focalLength: 35,
      focusDistance: mix(6, 4, share),
      aperture: 0.2,
    })
  },
}

const LANE = FRONT_LANE.level
const alongTheWall: readonly PathPoint[] = [
  [-16.4, 11.44],
  [-19.5, 11.44],
  [-22.32, 11.53],
]
const lostOverTheLane = flightThrough([
  [-1, -19.6, LANE + 2.5, 12.9],
  [0, -21.6, LANE + 1.75, 12.95],
  [0.7, -22.9, LANE + 1.35, 12.8],
  [1.2, -23.6, LANE + 1.3, 12.7],
  [1.7, -24.2, LANE + 1.55, 12.5],
  [2.2, -25.4, LANE + 2.3, 12.1],
  [2.8, -27.6, LANE + 3.3, 11.3],
  [3.6, -32.5, LANE + 5, 10.2],
])
const ON_THE_WALL = new Vector3(-22.24, LANE + 0.91, 11.96)
const FROM_CHEST_TO_HEART = new Vector3(0.03, 0.07, 0.15)
const towardsHerShoulder = new Vector3(-0.1, 0.6, 0.75)
const againstHerChest = new Vector3(1, 0, 0)
const chest = new Matrix4()
const heart = new Vector3()

function restHandOnHeart(celeste: Performer, sunk = 0) {
  celeste.chestFrame(chest)
  heart.copy(FROM_CHEST_TO_HEART).applyMatrix4(chest).y -= sunk
  celeste.reachTo('right', heart, 0.8, 'palm')
  celeste.setHand('right', 'flat', 0.8, 0.6)
  celeste.pointFingers('right', towardsHerShoulder)
  celeste.turnPalm('right', againstHerChest)
}

function leanOnTheWall(celeste: Performer) {
  celeste.reachTo('left', ON_THE_WALL, 0.6, 'palm')
  celeste.setHand('left', 'flat', 1, 0.5)
}

const lowSun = sunOnFace(16.6, { key: 0.8, fill: 0.6, rim: 1.2 })

const lane: Shot = {
  name: 'lane',
  from: atBar(15, 3),
  to: atBar(16, 3),
  light: lowSun.plan,
  prerollSeconds: 1,
  begin({ celeste, shawl }) {
    celeste.enter(alongTheWall[0][0], alongTheWall[0][1], WEST)
    shawl.setFlight({ pitch: 0.8, roll: 0.7, billow: 1.4 })
    shawl.flyAlong(lostOverTheLane)
  },
  act({ celeste, shawl }, seconds) {
    celeste.followPath(alongTheWall, walkedDistance(seconds + 1, 1.75, 5.93, 0.3, 1.5))
    leanIntoTheHurry(celeste, 1 - eased(seconds, 1.7, 2.6))
    celeste.setWind(downhillWind)
    celeste.setBreath(1, 34)
    celeste.express({ wonder: 0.15, browLift: 0.35, sorrow: 0.45, mouthOpen: 0.4 })
    watchShawl(celeste, shawl, 0.65)
    if (seconds < 2.1) return
    leanOnTheWall(celeste)
    if (seconds < 2.8) return
    restHandOnHeart(celeste)
  },
  frame(camera, seconds, { celeste }) {
    const share = eased(seconds, -0.5, 4)
    look(camera, {
      from: [mix(-37.3, -36.7, share), LANE + 1.45, 11.2],
      to: [-22.4, mix(LANE + 1, LANE + 1.08, share), 11.72],
      focalLength: 100,
      focusDistance: mix(18.6, 14.35, eased(seconds, 0, 2.8)),
      aperture: 0.45,
    })
    lowSun.follow(celeste, camera)
  },
}

const goldLight = sunOnFace(17.6, { key: 0.8, fill: 0.7, rim: 1.8 })
const RESTS = { x: -22.32, z: 11.53 }
const upAndAway = flightThrough([
  [-1, -31, 1.4, 11],
  [0, -33, 2.8, 10.4],
  [2.2, -37.5, 6.6, 8.5],
])
const farRed = new Vector3()
const GIVES_UP_AT = 0.65

const lookingUp: Shot = {
  name: 'lookingUp',
  from: atBar(16, 3),
  to: atBar(17),
  light: goldLight.plan,
  prerollSeconds: 1.6,
  begin({ celeste }) {
    celeste.enter(RESTS.x, RESTS.z, WEST)
  },
  act({ celeste }, seconds) {
    const givenUp = eased(seconds, GIVES_UP_AT, 2.1)
    const isGivingUp = seconds > GIVES_UP_AT
    leanOnTheWall(celeste)
    restHandOnHeart(celeste, givenUp * 0.02)
    celeste.setWind(downhillWind)
    celeste.setBreath(isGivingUp ? 0.1 : 1, isGivingUp ? 9 : 26)
    upAndAway(seconds + 1, farRed)
    celeste.lookAt(farRed, 0.42)
    celeste.closeEyes(isGivingUp ? 0.14 : 0, 0.9)
    celeste.tiltHead(isGivingUp ? 0.06 : 0, 1.3)
    celeste.lean(isGivingUp ? 0.13 : 0.02, 1.2)
    if (isGivingUp) celeste.express({ wonder: 0, browLift: 0.4, sorrow: 0.45, mouthOpen: 0.06 }, 1)
    else celeste.express({ wonder: 0.3, browLift: 0.45, sorrow: 0.15, mouthOpen: 0.35 }, 0.5)
  },
  frame(camera, seconds, { celeste }) {
    const share = eased(seconds, -0.6, 2.6)
    look(camera, {
      from: [RESTS.x - mix(2.5, 2.35, share), LANE + 1.42, RESTS.z + mix(1.1, 1.05, share)],
      to: [RESTS.x - 0.1, LANE + mix(1.39, 1.37, share), RESTS.z + 0.13],
      focalLength: 85,
      aperture: 0.45,
    })
    goldLight.follow(celeste, camera)
  },
}

export const laneShots = [westSteps, lane, lookingUp]
