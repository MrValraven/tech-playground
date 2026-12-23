import { Vector3 } from 'three'
import { eased, mix } from '../../screenplay/easing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { holdBothHands } from './asInThePhotograph'
import { betweenLeads, dance, drift, FLOOR_LEVEL, nestle, openShawl, orbit, takeTheFloor } from './danceFloor'
import { festaNight, lanternsOn } from './night'

const heart = new Vector3()
const centre = new Vector3()
const eyes = new Vector3()

const DANCE_FROM = new Vector3(-1.45, FLOOR_LEVEL + 1.3, 20.3)
const DANCE_TO = new Vector3(-1.6, FLOOR_LEVEL + 1.3, 20.15)
const DANCE_ENTERS = -1.2
const ARMS_OPEN = atBar(29, 2) - atBar(29)
const ARMS_CLOSE = ARMS_OPEN + 0.85
const QUARTER_TURN = 92

const lingeringWaltz = (seconds: number) => atBar(29) + seconds - eased(seconds, 0, ARMS_OPEN * 2)
const lensDegrees = (seconds: number) => mix(84, 127, eased(seconds, -1.4, 5))
const pairAngle = (seconds: number) =>
  ((lensDegrees(ARMS_OPEN) - (seconds - ARMS_OPEN) * 5 - QUARTER_TURN * eased(seconds, ARMS_CLOSE - 0.15, ARMS_CLOSE + 2.75)) / 180) * Math.PI
const openness = (seconds: number) => eased(seconds, 0.05, ARMS_OPEN) - 0.4 * eased(seconds, ARMS_CLOSE, ARMS_CLOSE + 1.2)

export const waltzing: Shot = {
  name: 'dance',
  from: atBar(29),
  to: atBar(30),
  prerollSeconds: 1.2,
  light: (_seconds, world) =>
    festaNight(
      lanternsOn({
        subject: betweenLeads(world, 1.15, heart),
        reach: 1.3,
        key: 1.8,
        keyFrom: [1.5, 1.7, -1.7],
        fill: 0.45,
        fillFrom: [2.6, 0.2, 1.2],
        rim: 1.5,
        rimFrom: [-1.9, 1.7, 0.9],
      })
    ),
  begin(world) {
    takeTheFloor(world, lingeringWaltz(DANCE_ENTERS))
    world.celeste.express({ smile: 0.25, wonder: 0.2 }, 0.01)
    world.graca.express({ smile: 0.6, browLift: 0.2 }, 0.01)
  },
  act(world, seconds) {
    const { celeste, graca } = world
    dance(world, lingeringWaltz(seconds))
    openShawl(world, seconds - DANCE_ENTERS, mix(0.67, 1, eased(seconds, ARMS_CLOSE, ARMS_CLOSE + 1.2)))
    holdBothHands(world, pairAngle(seconds), openness(seconds))
    celeste.lookAt(graca.eyes(eyes), 0.6)
    if (seconds > 0.35) celeste.express({ smile: 0.9, wonder: 0, browLift: 0.15, mouthOpen: 0.55 }, 0.6)
    if (seconds > 0.25) graca.express({ smile: 0.95, browLift: 0.15, mouthOpen: 0.65 }, 0.6)
    if (seconds > ARMS_CLOSE + 0.2) celeste.express({ smile: 0.5, wonder: 0.1, mouthOpen: 0 }, 0.9)
    if (seconds > ARMS_CLOSE + 0.4) graca.express({ smile: 0.72, browLift: 0.25, mouthOpen: 0 }, 0.9)
  },
  frame(camera, seconds) {
    const share = eased(seconds, -1.4, 5)
    drift(DANCE_FROM, DANCE_TO, share, centre)
    orbit(camera, { centre, degrees: lensDegrees(seconds), distance: mix(3.8, 3.2, share), height: 1.3 })
    camera.target.copy(centre)
    camera.focalLength = 50
    camera.focusDistance = mix(3.8, 3.2, share)
    camera.aperture = 0.9
  },
}

const PAST_HER_SHOULDER = new Vector3(0.6, FLOOR_LEVEL + 1.3, 17.6)
const CLOSE_FROM = new Vector3(-1.72, FLOOR_LEVEL + 1.37, 20.15)
const CLOSE_TO = new Vector3(-1.86, FLOOR_LEVEL + 1.37, 20.2)
const CLOSE_ENTERS = -1.2
const CLOSE_LASTS = atBar(31) - atBar(30)
const ALREADY_TURNED = 1.3

const settlingWaltz = (seconds: number) => atBar(30) + ALREADY_TURNED + seconds * (1 - ALREADY_TURNED / CLOSE_LASTS)
const strokeOfHerHand = (seconds: number) => 0.045 * (eased(seconds, 1.5, 2.4) - eased(seconds, 2.6, 3.7))

export const danceClose: Shot = {
  name: 'danceClose',
  from: atBar(30),
  to: atBar(31),
  prerollSeconds: 1.2,
  light: (_seconds, { celeste }) =>
    festaNight(
      lanternsOn({
        subject: celeste.eyes(heart),
        reach: 0.9,
        key: 2.3,
        keyFrom: [-0.35, 1.5, -1.5],
        fill: 0.45,
        fillFrom: [0.9, 0.1, -2.2],
        rim: 2.4,
        rimFrom: [-1.5, 1, 0.9],
      })
    ),
  begin(world) {
    takeTheFloor(world, settlingWaltz(CLOSE_ENTERS))
    world.celeste.express({ smile: 0.25, wonder: 0, browLift: 0.1 }, 0.01)
    world.graca.express({ smile: 0.6, browLift: 0.2 }, 0.01)
  },
  act(world, seconds) {
    const { celeste } = world
    dance(world, settlingWaltz(seconds))
    nestle(world, mix(0.5, 1, eased(seconds, 0.5, 2.5)), strokeOfHerHand(seconds))
    celeste.lookAt(seconds < 0.4 ? world.graca.eyes(eyes) : PAST_HER_SHOULDER, 0.75)
    celeste.setBreath(seconds < 1.3 ? 0.3 : 0.75, 11)
    if (seconds > 1.9) celeste.closeEyes(1, 1.2)
    if (seconds > 1.8) celeste.express({ smile: 0.52, wonder: 0, browLift: 0.08 }, 1.5)
  },
  frame(camera, seconds, { celeste }) {
    const share = eased(seconds, -1.2, 4)
    drift(CLOSE_FROM, CLOSE_TO, eased(seconds, 0.6, 4.4), centre)
    orbit(camera, { centre, degrees: mix(192, 166, share), distance: 2.3, height: 1.55 })
    camera.target.copy(centre)
    camera.focalLength = 85
    camera.focusDistance = camera.position.distanceTo(celeste.eyes(eyes))
    camera.aperture = 0.45
  },
}
