import { Matrix4, Vector3 } from 'three'
import { POSE } from '../../../alfama-tram/people/figure'
import { FRONT_LANE } from '../../../alfama-tram/terrain'
import type { Performer } from '../../cast/performer'
import { lightFace } from '../../light/rig/faceLight'
import { eased, mix } from '../../screenplay/easing'
import { look } from '../../screenplay/framing'
import type { LightPlan, Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { courseAlong } from './course'

const LANE = FRONT_LANE.level
const STANDS = { x: -8.4, z: 11.55 }
const TOWARDS_THE_RIVER = 1.35
const ALONG_THE_RIVER = 1.75
const FINAL_SUN: LightPlan = { hour: 19.45, sunDirection: [-0.13, 0.115, 0.97] }

const besideTheShawl = new Vector3(5, 0, 0)
const riverWind = new Vector3(0.7, 0.1, 0.6)
const townWind = new Vector3(-0.6, 0.15, -1.1)
const WIND_TURNS = 2.2
const SUN_DAZZLES = 2.55
const lensSpot = new Vector3(STANDS.x + 1.46, LANE + 1.41, STANDS.z - 2.34)
const NEARER_TO_THE_LENS = 0.32
const whereItVanished = new Vector3(-2, 3.4, 26)
const chest = new Matrix4()
const reachedSpot = new Vector3()
const heldSpot = new Vector3()
const seen = new Vector3()
const subject = new Vector3()

const upAndBackToTown = courseAlong(
  [
    [-7.8, -1.5, 12.8],
    [-7.8, -1.4, 13.2],
    [-7.8, -1.1, 13.7],
    [-7.8, -0.8, 14.3],
    [-7.8, -0.4, 15.4],
    [-7.8, 0.4, 17.2],
    [-7.7, 1.9, 20.4],
    [-7.4, 3.6, 23.9],
    [-7, 4.9, 25.8],
    [-8.1, 6, 25.2],
    [-9.3, 7.6, 23.3],
    [-10.2, 9.7, 21.3],
    [-10.7, 11.8, 19.5],
  ],
  -0.9,
  0.45
)

const homeAboveHer = courseAlong(
  [
    [-8, -0.5, 37],
    [-10.3, -0.5, 35.2],
    [-12.5, -0.4, 33.5],
    [-14.6, -0.3, 31.2],
    [-16.5, -0.1, 29],
    [-18.4, 0.1, 26.9],
    [-20.5, -0, 24.6],
    [-22.7, -0.1, 22.4],
    [-24.9, -0.1, 20],
  ],
  0.35,
  0.25
)

function standOnToes({ figure, physique }: Performer, share: number) {
  const heel = share * 0.75
  figure.footing = 'choreographed'
  for (const foot of figure.feet) foot.pitch = heel
  figure.aim[POSE.hipHeight] = physique.hip * 0.992 + Math.sin(heel) * 0.12 * physique.scale
}

function stretchAfter(celeste: Performer, share: number, strain: number) {
  celeste.figure.aim[POSE.lean] = celeste.physique.stoop + 0.13 * share + 0.05 * strain
  celeste.shoulder('right', reachedSpot)
  reachedSpot.add(seen.set(0.62, 0.1 + share * 0.34 + strain * 0.12, 0.5).multiplyScalar(0.5 + 0.5 * share))
  celeste.reachTo('right', reachedSpot, 0.5, 'fingertips')
  celeste.setHand('right', 'reach', 1, 0.4)
  celeste.pointFingers('right', seen)
}

const reach: Shot = {
  name: 'reach',
  from: atBar(19),
  to: atBar(20),
  light: FINAL_SUN,
  prerollSeconds: 0.9,
  begin({ celeste, shawl }) {
    celeste.enter(STANDS.x, STANDS.z, TOWARDS_THE_RIVER)
    shawl.setFlight({ pitch: 0.7, roll: 0.5, rollSwing: 0.6, billow: 1.4 })
    shawl.flyAlong((elapsed, target) => upAndBackToTown(elapsed - 0.9, target))
  },
  act({ celeste, shawl }, seconds) {
    const strain = eased(seconds, 0.7, 2.2)
    standOnToes(celeste, strain)
    stretchAfter(celeste, eased(seconds, -0.6, 1), strain)
    celeste.figure.setArm('left', -0.25, 0.22, 0.4)
    celeste.setWind(seconds < WIND_TURNS ? riverWind : townWind)
    celeste.setBreath(0.6, 20)
    celeste.express({ wonder: 0.2, browLift: 0.45, sorrow: 0.45, mouthOpen: 0.2 })
    celeste.closeEyes(seconds < SUN_DAZZLES ? 0 : 0.45, 0.35)
    if (seconds < SUN_DAZZLES) celeste.lookAt(shawl.middle(seen).add(besideTheShawl), 0.75)
    else celeste.lookAt(whereItVanished, 0.75)
  },
  frame(camera, seconds) {
    const share = eased(seconds, -0.8, 4.2)
    look(camera, {
      from: [-7.04, LANE + mix(0.95, 0.92, share), mix(9.32, 9.28, share)],
      to: [-7.96, LANE + mix(1.68, 1.74, share), 12.16],
      focalLength: 30,
      focusDistance: 2.7,
      aperture: 0.3,
    })
  },
}

function breatheOut(celeste: Performer, seconds: number) {
  const isEmptied = seconds > 0.75
  celeste.setBreath(isEmptied ? 0.12 : 0.95, isEmptied ? 10 : 24)
  celeste.lean(isEmptied ? 0.05 : -0.03, isEmptied ? 1.1 : 0.4)
  celeste.tiltHead(seconds > 0.65 ? 0.13 : 0, 1.1)
  celeste.closeEyes(isEmptied ? 0.16 : 0, 0.9)
  if (seconds < 0.4) celeste.express({ wonder: 0.25, browLift: 0.4, sorrow: 0.3, mouthOpen: 0.12, smile: 0 }, 0.3)
  else if (seconds < 1.45) celeste.express({ wonder: 0, browLift: 0.1, sorrow: 0.5, mouthOpen: 0.1 }, 0.7)
  else celeste.express({ browLift: 0, sorrow: 0.28, mouthOpen: 0 }, 0.8)
}

const lettingGoLight: LightPlan = { ...FINAL_SUN }

const lettingGo: Shot = {
  name: 'lettingGo',
  from: atBar(20),
  to: atBar(20, 3) + 0.3,
  light: lettingGoLight,
  prerollSeconds: 1,
  begin({ celeste, shawl }) {
    celeste.enter(STANDS.x, STANDS.z, ALONG_THE_RIVER)
    shawl.setFlight({ pitch: 0.35, roll: 0.15, rollSwing: 0.3, billow: 1.8 })
    shawl.flyAlong((elapsed, target) => homeAboveHer(elapsed - 1, target).lerp(lensSpot, NEARER_TO_THE_LENS))
  },
  act({ celeste }, seconds) {
    const sunk = eased(seconds, 0.3, 1.5)
    celeste.setWind(townWind)
    celeste.chestFrame(chest)
    heldSpot.set(mix(-0.1, -0.18, sunk), mix(0.38, -0.55, sunk), 0.68 - 0.44 * sunk + 0.1 * Math.sin(sunk * Math.PI)).applyMatrix4(chest)
    celeste.reachTo('right', heldSpot, 0.12, 'palm')
    celeste.turnPalm('right', seen.set(0.1, -1, 0.25))
    if (seconds < 0) celeste.setHand('right', 'reach', 1, 0.3)
    else celeste.setHand('right', 'grip', 0.62, 1)
    breatheOut(celeste, seconds)
    if (seconds < 0.4) celeste.lookAt(seen.set(4, 5.5, 17), 0.75)
    else if (seconds < 1.45) celeste.lookAt(celeste.palm('right', seen).setY(Math.max(seen.y, LANE + 0.85)), 0.6)
    else celeste.lookAt(seen.set(12, -1.6, 12.5), 0.55)
  },
  frame(camera, seconds, { celeste }) {
    const share = eased(seconds, -0.6, 3.4)
    look(camera, {
      from: [STANDS.x + mix(1.5, 1.42, share), LANE + mix(1.42, 1.4, share), STANDS.z - mix(2.4, 2.28, share)],
      to: [STANDS.x + 0.2, LANE + mix(1.4, 1.36, share), STANDS.z],
      focalLength: 85,
      aperture: 0.5,
    })
    celeste.eyes(subject)
    const shade = eased(seconds, 0.75, 1.1) - eased(seconds, 1.3, 1.7)
    lettingGoLight.rig = lightFace({ subject, camera: camera.position, source: [subject.x + 3, subject.y + 0.9, subject.z + 1.6], key: mix(1.6, 0.75, shade), fill: 0.8, rim: 1.8 })
  },
}

export const laneWallShots = [reach, lettingGo]
