import { Vector3 } from 'three'
import type { FilmWorld } from '../../stage/filmWorld'
import { eased, mix } from '../../screenplay/easing'
import type { LightPlan, Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { boardTram, steer } from '../morning/driving'

const BESIDE_THE_TERRACE = 16
const CLEAR_OF_THE_WIPER = 0.18
const CLOTH_FALLS = 0.12
const FACE_IS_FREE = 1.2
const FOLLOWS_THE_FLOWERS = 1.55
const BREATH_CATCHES = 1.75
const KNOWS = 2.05
const LOOKS_TO_THE_HILL = 2.6

const dusk: LightPlan = { hour: 20.3 }
const glass = new Vector3()
const uphill = new Vector3()
const seen = new Vector3()
const subject = new Vector3()

function letTheClothFall({ shawl, tram }: FilmWorld, seconds: number, frameTime: number) {
  if (seconds < CLOTH_FALLS) return
  if (seconds - frameTime < CLOTH_FALLS) {
    tram.windscreenSpot(glass)
    glass.y -= 0.28
    shawl.settleOver(glass, tram.forward(uphill))
  }
  shawl.setPresence(mix(0.5, 1, eased(seconds, CLOTH_FALLS, CLOTH_FALLS + 0.35)))
}

function lookFromTheGlass({ graca, tram }: FilmWorld, ahead: number, up: number, aside: number, headShare: number) {
  tram.windscreenSpot(seen).addScaledVector(tram.forward(uphill), ahead)
  graca.lookAt(seen.set(seen.x, seen.y + up, seen.z + aside), headShare)
}

function lookFromTheClothToTheHill(world: FilmWorld, seconds: number) {
  if (seconds < CLOTH_FALLS) lookFromTheGlass(world, 1.2, -0.75, 0.1, 0.7)
  else if (seconds < 0.75) lookFromTheGlass(world, 0.9, 0.8, -0.3, 0.65)
  else if (seconds < FOLLOWS_THE_FLOWERS) lookFromTheGlass(world, 0.05, -0.3, 0.18, 0.5)
  else if (seconds < LOOKS_TO_THE_HILL) lookFromTheGlass(world, 0.05, -0.24, -0.3, 0.45)
  else lookFromTheGlass(world, 5, 2.4, -2.6, 0.6)
}

function feelIt({ graca }: FilmWorld, seconds: number) {
  const isCaught = seconds > BREATH_CATCHES
  graca.setBreath(isCaught ? 0.8 : 0.25, isCaught ? 30 : 12)
  graca.lean(isCaught ? -0.05 : 0.04, isCaught ? 0.35 : 0.6)
  graca.tiltHead(seconds > KNOWS ? 0.1 : 0, 0.7)
  graca.closeEyes(seconds < CLOTH_FALLS ? 0.3 : seconds < FACE_IS_FREE || isCaught ? 0 : 0.12, 0.25)
  if (seconds < CLOTH_FALLS) graca.express({ sorrow: 0.3, browLift: 0, wonder: 0, mouthOpen: 0, smile: 0 }, 0.1)
  else if (seconds < BREATH_CATCHES) graca.express({ sorrow: 0, browLift: 0.12, wonder: 0 }, 0.3)
  else if (seconds < KNOWS) graca.express({ browLift: 0.45, wonder: 0.35, mouthOpen: 0.16 }, 0.25)
  else if (seconds < LOOKS_TO_THE_HILL) graca.express({ browLift: 0.4, wonder: 0.6, mouthOpen: 0.05, smile: 0.25 }, 0.4)
  else graca.express({ browLift: 0.3, wonder: 0.3, mouthOpen: 0, smile: 0.38 }, 0.5)
}

const windscreen: Shot = {
  name: 'windscreen',
  from: atBar(20, 3) + 0.3,
  to: atBar(21),
  light: dusk,
  prerollSeconds: 1,
  begin(world) {
    const { graca, tram } = world
    boardTram(world, BESIDE_THE_TERRACE)
    const { x, y, z, heading } = graca.figure
    graca.standAt(x, y, z - CLEAR_OF_THE_WIPER, heading)
    tram.setGlassShare(0.25)
    tram.setHasPassengers(false)
    tram.setHasPaleWood(true)
  },
  act(world, seconds, frameTime) {
    steer(world, 'left')
    steer(world, 'right')
    letTheClothFall(world, seconds, frameTime)
    lookFromTheClothToTheHill(world, seconds)
    feelIt(world, seconds)
  },
  frame(camera, seconds, { tram, graca }) {
    const share = eased(seconds, -0.5, 2.7)
    tram.windscreenSpot(glass)
    camera.position.set(glass.x + mix(3.4, 1.12, share), glass.y + mix(0.05, 0.12, share), glass.z - mix(0.45, 0.6, share))
    camera.target.set(glass.x - 0.95, glass.y + mix(0.07, 0.1, share), glass.z - mix(0.08, 0.14, share))
    camera.focalLength = 60
    camera.focusDistance = camera.position.distanceTo(graca.eyes(subject))
    camera.aperture = 0.5
    dusk.rig = {
      subject,
      key: { from: [0.48, 0.08, -0.42], strength: 3, color: '#ffc78a' },
      fill: { from: [1.9, 0.1, 1], strength: 0.9 },
      rim: { from: [-0.9, 0.5, 0.5], strength: 2.4, color: '#ffc37a' },
    }
  },
}

export const tramWindowShots = [windscreen]
