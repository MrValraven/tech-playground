import { Vector3 } from 'three'
import { trackZ, streetHeight } from '../../alfama-tram/terrain'
import type { Performer } from '../cast/performer'
import type { Shot } from '../screenplay/shot'
import { eased, mix } from '../screenplay/easing'
import { move } from '../screenplay/framing'
import { atBar } from '../screenplay/timing'
import { LINE } from '../set/terrace'
import type { FilmWorld } from '../stage/filmWorld'
import { boardTram, nodTo, steer, touchCap, watchTheRails } from './morning/driving'
import { answerWithHalfAWave } from './morning/halfWave'
import { strainThePeg } from './morning/pegGrip'
import { MORNING, createCabinLight, createMorningFaceLight } from './morning/faceLight'

const CELESTE = { x: 11.56, z: 5.74 }
const CELESTE_EYES = new Vector3(11.65, 7.46, 5.72)
const TOWARD_THE_STREET = -2.55

const AT_THE_CORNER = { x: 12.6, z: 5.5 }
const FACING_THE_TRAM = 2.75
const AT_HER_FEET = new Vector3(12.75, 6.5, 4.85)
const UP_THE_STREET = new Vector3(24, 7.35, 2.6)
const PEG_POPS = atBar(9) - atBar(8, 3) - 0.035

const gracaLight = createCabinLight({
  key: { from: [0.42, 0.24, 0.42], strength: 1.5 },
  fill: { from: [0.6, 0.05, -0.35], strength: 0.4 },
  rim: { from: [-0.5, 0.35, -0.45], strength: 1.2 },
})
const celesteLight = createMorningFaceLight({ source: 'sun', key: 1.2, fill: 0.7, rim: 1.4 })

const lateLookLight = createMorningFaceLight({ source: 'sun', key: 0.45, fill: 0.5, rim: 0.7 })

const gracaEyes = new Vector3()
const lens = new Vector3()
const forward = new Vector3()

const GREETING_SPEED = 1.1
const tramArriving = (seconds: number) => -13.6 + seconds * 2.75 - 0.11 * seconds * seconds
const tramGreeting = (seconds: number) => -4.2 + seconds * GREETING_SPEED
const tramPassing = (seconds: number) => 0.1 + seconds * 1.7
const tramLeaving = (seconds: number) => 11.2 + seconds * 2.9

function hangInCalm({ shawl }: FilmWorld) {
  shawl.hangBetween(LINE.left, LINE.right)
  shawl.setWind(-0.25, 0, -0.12)
}

function standByTheShawl(celeste: Performer) {
  celeste.enter(CELESTE.x, CELESTE.z, TOWARD_THE_STREET)
  celeste.setBreath(0.5, 13)
}

export const morningShots: Shot[] = [
  {
    name: 'tramClimbs',
    from: atBar(5),
    to: atBar(6),
    light: MORNING,
    begin({ crowd }) {
      crowd.gather('morning')
    },
    act(world, seconds) {
      boardTram(world, tramArriving(seconds))
      steer(world, 'left')
      steer(world, 'right')
      watchTheRails(world)
    },
    frame(camera, seconds) {
      const x = 7.5
      move(
        camera,
        { from: [x, streetHeight(x) + 0.75, trackZ(x) + 2.6], to: [-4, 3.6, trackZ(-4) + 0.2], focalLength: 35 },
        { from: [x - 0.3, streetHeight(x) + 0.8, trackZ(x) + 2.3], to: [-1, 5.05, trackZ(-1) + 0.1], focalLength: 35 },
        eased(seconds, -1, 4.6)
      )
      camera.aperture = 0.35
    },
  },
  {
    name: 'driverGreets',
    from: atBar(6),
    to: atBar(7),
    light: gracaLight.plan,
    prerollSeconds: 1.4,
    begin: ({ tram }) => tram.setHasPassengers(false),
    act(world, seconds, frameTime) {
      const { graca } = world
      boardTram(world, tramGreeting(seconds), 0.55)
      steer(world, 'left')
      touchCap(world, eased(seconds, 0.8, 1.55) - eased(seconds, 2.2, 3), GREETING_SPEED * frameTime)
      if (seconds < 0.25) watchTheRails(world)
      else nodTo(graca, CELESTE_EYES, eased(seconds, 1.62, 1.86) - eased(seconds, 1.86, 2.2))
      if (seconds > 0.45) graca.express({ smile: 0.3, browLift: 0.3 }, 0.7)
      if (seconds > 1.66 && seconds < 1.7) graca.blink()
      if (seconds > 1.4) graca.express({ smile: 0.55, browLift: 0.6, wonder: 0.12 }, 0.8)
      if (seconds > 1.5) graca.tiltHead(0.14, 0.9)
      if (seconds > 2.4) graca.lean(0.05, 1)
    },
    frame(camera, seconds, { tram, graca }) {
      graca.eyes(gracaEyes)
      tram.forward(forward)
      tram.driverSpot(camera.position).addScaledVector(forward, 0.36)
      const across = mix(0.24, 0.18, eased(seconds, 0, 3.6))
      camera.position.x -= forward.z * across
      camera.position.z += forward.x * across
      camera.position.y = gracaEyes.y - 0.05
      camera.target.copy(gracaEyes)
      camera.target.y -= 0.03
      camera.focalLength = 37
      camera.focusDistance = camera.position.distanceTo(gracaEyes)
      camera.aperture = 0.45
      gracaLight.follow(graca)
    },
  },
  {
    name: 'celesteLooksDown',
    from: atBar(7),
    to: atBar(8),
    light: celesteLight.plan,
    prerollSeconds: 1.4,
    begin(world) {
      standByTheShawl(world.celeste)
      hangInCalm(world)
    },
    act(world, seconds) {
      const { celeste, graca, shawl } = world
      boardTram(world, tramPassing(seconds))
      shawl.avoid(celeste.colliders)
      answerWithHalfAWave(celeste, graca.eyes(gracaEyes), seconds)
    },
    frame(camera, seconds, { celeste }) {
      move(
        camera,
        { from: [10.86, 7.42, 3.78], to: [11.41, 7.29, 5.75], focalLength: 53 },
        { from: [10.89, 7.41, 3.9], to: [11.41, 7.28, 5.75], focalLength: 54 },
        eased(seconds, -0.5, 4.2)
      )
      camera.focusDistance = camera.position.distanceTo(celeste.eyes(lens))
      celesteLight.follow(celeste, camera)
    },
  },
  {
    name: 'tramLeaves',
    from: atBar(8),
    to: atBar(8, 3),
    light: lateLookLight.plan,
    prerollSeconds: 1.4,
    begin(world) {
      hangInCalm(world)
      world.celeste.enter(AT_THE_CORNER.x, AT_THE_CORNER.z, FACING_THE_TRAM)
      world.celeste.setBreath(0.6, 13)
    },
    act(world, seconds) {
      const { celeste } = world
      boardTram(world, tramLeaving(seconds))
      const turned = eased(seconds, 0.6, 1.7)
      celeste.stepTo(AT_THE_CORNER.x, AT_THE_CORNER.z, FACING_THE_TRAM - 0.5 * turned)
      if (seconds < 0.55) celeste.express({ sorrow: 0.45 }, 0.6)
      else if (seconds < 1.3) celeste.express({ sorrow: 0.2, browLift: 0.45, wonder: 0.3 }, 0.5)
      else celeste.express({ sorrow: 0.5, browLift: 0.15, wonder: 0.05 }, 0.7)
      if (seconds > 1.15) celeste.lean(0.13, 0.9)
      if (seconds > 1.3) celeste.tiltHead(0.08, 0.9)
      if (seconds < 0.55) celeste.lookAt(AT_HER_FEET, 0.85)
      else celeste.lookAt(UP_THE_STREET, 0.8)
      watchTheRails(world)
    },
    frame(camera, seconds, { celeste }) {
      move(
        camera,
        { from: [12.98, 7.5, 7.02], to: [13.5, 7.36, -1], focalLength: 33 },
        { from: [13.04, 7.5, 6.96], to: [13.62, 7.36, -1], focalLength: 33 },
        eased(seconds, -0.5, 2.6)
      )
      camera.focusDistance = camera.position.distanceTo(celeste.eyes(lens))
      camera.aperture = 0.22
      lateLookLight.follow(celeste, camera)
    },
  },
  {
    name: 'pegLoosens',
    from: atBar(8, 3),
    to: atBar(9),
    light: MORNING,
    begin(world) {
      hangInCalm(world)
    },
    act: (world, seconds) => strainThePeg(world, seconds, PEG_POPS),
    frame(camera, seconds) {
      const { x, y, z } = LINE.right
      move(
        camera,
        { from: [x + 0.32, y - 0.05, z - 0.78], to: [x - 0.07, y - 0.035, z], focalLength: 100, aperture: 0.7 },
        { from: [x + 0.28, y - 0.04, z - 0.66], to: [x - 0.05, y - 0.02, z], focalLength: 100, aperture: 0.7 },
        eased(seconds, -0.4, 2.8)
      )
    },
  },
]
