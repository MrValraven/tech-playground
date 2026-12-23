import { Matrix4, Vector3 } from 'three'
import { LOW_TOWN } from '../../../alfama-tram/terrain'
import type { Performer, Side } from '../../cast/performer'
import { eased, mix } from '../../screenplay/easing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import type { FilmWorld } from '../../stage/filmWorld'
import { openShawl } from './danceFloor'
import { festaNight, lanternsOn } from './night'

const SOUTH = 0
const GRACA_SIDE = -16.24
const CELESTE_SIDE = -15.68
const BETWEEN_THEM = (GRACA_SIDE + CELESTE_SIDE) / 2
const STAIR_FOOT = 19.1
const STAIR_SLOPE = 0.595
const EYE_HEIGHT = 1.5
const HALF_SENSOR = 9
const EYES_ABOVE_MIDDLE = 0.32
const PACE = 0.62
const HAND_HEIGHT = 0.9
const HALF_PALM = 0.014

const walkedTo = (seconds: number) => 15.55 + seconds * PACE
const EDGE_OF_THE_SHAWL = new Vector3(0.09, -0.13, 0.19)
const chest = new Matrix4()
const joined = new Vector3()
const aim = new Vector3()
const eyes = new Vector3()
const between = new Vector3()
const LOOK_LANDS = atBar(28, 4) - atBar(28)
const GRACA_BLINKS = LOOK_LANDS - 0.45
const HALF_A_STEP_AHEAD = 0.1

interface Glance {
  yaw: number
  rise: number
}

const DOWN_THE_STEPS: Glance = { yaw: 0.05, rise: -0.42 }
const TOWARDS_THE_LANTERNS: Glance = { yaw: 0.95, rise: -0.06 }
const UP_AT_GRACA: Glance = { yaw: -1.2, rise: 0.1 }
const ACROSS_AT_CELESTE: Glance = { yaw: 1.25, rise: -0.1 }

function glance(performer: Performer, from: Glance, to: Glance, share: number, headShare: number) {
  const yaw = mix(from.yaw, to.yaw, share)
  performer.eyes(eyes)
  eyes.x += Math.sin(yaw) * 3
  eyes.y += mix(from.rise, to.rise, share) * 3
  eyes.z += Math.cos(yaw) * 3
  performer.lookAt(eyes, headShare)
}

function lookAround({ celeste, graca }: FilmWorld, seconds: number) {
  if (seconds < 2.4) glance(celeste, DOWN_THE_STEPS, TOWARDS_THE_LANTERNS, eased(seconds, 0.8, 1.6), 0.65)
  else glance(celeste, TOWARDS_THE_LANTERNS, UP_AT_GRACA, eased(seconds, LOOK_LANDS - 0.75, LOOK_LANDS), 0.65)
  if (seconds < 1.4) glance(graca, ACROSS_AT_CELESTE, DOWN_THE_STEPS, eased(seconds, 0.3, 1.1), 0.85)
  else glance(graca, DOWN_THE_STEPS, ACROSS_AT_CELESTE, eased(seconds, 2.1, 2.9), 0.85)
}

function takeHand(performer: Performer, side: Side, towards: number) {
  performer.setHand(side, 'cup', 0.8, 0.2)
  performer.turnPalm(side, aim.set(towards, 0, 0))
  performer.pointFingers(side, aim.set(towards * 0.25, -0.75, 0.65))
  joined.x -= towards * HALF_PALM
  performer.reachTo(side, joined, 0.4, 'palm')
  joined.x += towards * HALF_PALM
}

function walkHandInHand({ celeste, graca }: FilmWorld) {
  joined.set((celeste.figure.x + graca.figure.x) / 2, (celeste.figure.y + graca.figure.y) / 2 + HAND_HEIGHT, celeste.figure.z + 0.17)
  takeHand(graca, 'left', 1)
  takeHand(celeste, 'right', -1)
}

function holdTheShawl({ celeste }: FilmWorld) {
  celeste.chestFrame(chest)
  celeste.setHand('left', 'grip', 0.75, 0.3)
  celeste.reachTo('left', joined.copy(EDGE_OF_THE_SHAWL).applyMatrix4(chest), 0.4, 'grasp')
}

export const downToTheSquare: Shot = {
  name: 'downToTheSquare',
  from: atBar(28),
  to: atBar(29),
  prerollSeconds: 1.4,
  light: (seconds, { celeste, graca }) => {
    between.set((celeste.figure.x + graca.figure.x) / 2, celeste.figure.y + 1.15, celeste.figure.z)
    const nearness = eased(seconds, -1, 4.4)
    return festaNight(
      lanternsOn({
        subject: between,
        reach: 1.7,
        key: mix(2.1, 1.5, nearness),
        keyFrom: [2.2, 1.1, 2.9],
        fill: 0.8,
        fillFrom: [-1.6, 0.1, 3],
        rim: 1.6,
        rimFrom: [-1.4, 1.9, -2.2],
      }),
      1.35
    )
  },
  begin({ celeste, graca, shawl, crowd }) {
    crowd.gather('festa')
    celeste.enter(CELESTE_SIDE, walkedTo(-1.4), SOUTH)
    graca.enter(GRACA_SIDE, walkedTo(-1.4) + HALF_A_STEP_AHEAD, SOUTH)
    celeste.figure.footing = 'walking'
    graca.figure.footing = 'walking'
    graca.setHasCap(false)
    celeste.express({ smile: 0.15, wonder: 0.25 }, 0.01)
    graca.express({ smile: 0.9, browLift: 0.4 }, 0.01)
    shawl.wearOn(celeste)
    shawl.avoid(graca.colliders)
  },
  act(world, seconds, frameTime) {
    const { celeste, graca } = world
    celeste.stepTo(CELESTE_SIDE, walkedTo(seconds), SOUTH)
    graca.stepTo(GRACA_SIDE, walkedTo(seconds) + HALF_A_STEP_AHEAD, SOUTH)
    openShawl(world, seconds + 1.4, 0.66)
    walkHandInHand(world)
    holdTheShawl(world)
    lookAround(world, seconds)
    if (seconds >= GRACA_BLINKS && seconds - frameTime < GRACA_BLINKS) graca.blink()
    if (seconds > 1.4) celeste.express({ smile: 0.4, wonder: 0.35, browLift: 0.3 }, 1.4)
    if (seconds > LOOK_LANDS) celeste.express({ smile: 0.6, wonder: 0.15, browLift: 0.3 }, 0.8)
  },
  frame(camera, seconds) {
    const share = eased(seconds, -1.6, 5)
    const couple = walkedTo(seconds)
    const stepLevel = LOW_TOWN + (STAIR_FOOT - couple) * STAIR_SLOPE
    const focalLength = mix(35, 38, share)
    camera.position.set(mix(-15.1, -15.3, share), -6.42, mix(21, 20.75, share))
    const halfPicture = ((camera.position.z - couple) * HALF_SENSOR) / focalLength
    camera.target.set(BETWEEN_THEM + 0.1, stepLevel + EYE_HEIGHT - halfPicture * EYES_ABOVE_MIDDLE, couple)
    camera.focalLength = focalLength
    camera.focusDistance = camera.position.distanceTo(camera.target)
    camera.aperture = 0.5
  },
}
