import { Vector3 } from 'three'
import { walkedDistance } from '../../cast/performer'
import type { PathPoint } from '../../cast/performer'
import { eased, mix } from '../../screenplay/easing'
import { look, move } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { LAMP_COMES_ON, lampShareAt, LANTERN_SPOT } from '../../set/terrace/pergolaLantern'
import { faceDown, MUSIC_BELOW, PRINT_SPOT, sitWithPrint } from './faceDown'
import { carriedAtSide } from './hands'
import { EAST, eveningLight, lampsOn, PRINT_REST } from './stage'
import { levelOnTerraceSteps, standOnTerraceSteps } from './terraceSteps'

const STEPS_PATH: readonly PathPoint[] = [
  [6.9, 5.2],
  [11.5, 5.2],
]
const CLIMB = { startsAt: -2, pace: 0.55, distance: 4.4 }

const eyes = new Vector3()
const aside = new Vector3(0, 0, -1)

export const waitingShots: Shot[] = [
  {
    name: 'emptyLine',
    from: atBar(21),
    to: atBar(22),
    light(seconds, world) {
      const lamp = lampShareAt(atBar(21) + seconds)
      const { x, y, z } = world.celeste.eyes(eyes)
      const rig = lampsOn(eyes, { key: 4.5 * lamp, fill: 0.3, rim: 0.5, reach: 1.9, keyFrom: [LANTERN_SPOT.x - x, LANTERN_SPOT.y - y, LANTERN_SPOT.z - z + 0.3] })
      return { hour: mix(20.38, 20.5, eased(seconds, 0, 4)), sunStrength: 0, saturation: 0.94, rig }
    },
    begin({ celeste, photograph }) {
      sitWithPrint(celeste)
      photograph.layOn(PRINT_REST.x, PRINT_REST.height, PRINT_REST.z, PRINT_REST.turn)
    },
    act({ celeste }, seconds) {
      const isLit = seconds > LAMP_COMES_ON + 0.45
      celeste.lookAt(isLit ? LANTERN_SPOT : PRINT_SPOT, isLit ? 0.6 : 0.8)
    },
    frame(camera, seconds) {
      move(
        camera,
        { from: [10.92, 7.88, 6.02], to: [14.92, 7.58, 6.2], focalLength: 40, aperture: 0.3 },
        { from: [11.02, 7.87, 6.02], to: [15.02, 7.57, 6.2], focalLength: 40, aperture: 0.3 },
        eased(seconds, -1.5, 5.2)
      )
      camera.focusDistance = mix(0.82, 6.9, eased(seconds, 0.95, 2))
    },
  },
  faceDown,
  {
    name: 'footsteps',
    from: atBar(23),
    to: atBar(24),
    prerollSeconds: 1.5,
    light: eveningLight(20.7, ({ graca }) => {
      const { x, y, z } = graca.figure
      return lampsOn(eyes.set(x + 0.1, y + 0.4, z), { key: 1.6, fill: 0.9, rim: 1.4 })
    }),
    begin({ celeste, graca, photograph, shawl }) {
      sitWithPrint(celeste)
      photograph.layOn(PRINT_REST.x, PRINT_REST.height, PRINT_REST.z, PRINT_REST.turn)
      photograph.turnFace(1)
      graca.enter(STEPS_PATH[0][0], STEPS_PATH[0][1], EAST)
      standOnTerraceSteps(graca.figure)
      graca.setHasCap(false)
      graca.setHand('right', 'cup', 1, 0.01)
      shawl.holdByHands(carriedAtSide(graca))
      shawl.setUnfolding(0.8)
    },
    act({ celeste, graca }, seconds) {
      const { startsAt, pace, distance } = CLIMB
      const walked = walkedDistance(seconds - startsAt, pace, distance, 0.3, 0.5)
      graca.followPath(STEPS_PATH, walked)
      standOnTerraceSteps(graca.figure)
      if (walked >= distance) graca.figure.footing = 'standing'
      graca.figure.holdHand('right', -0.27, 0.76, 0.04)
      graca.turnPalm('right', aside)
      celeste.lookAt(MUSIC_BELOW, 0.5)
    },
    frame(camera, seconds) {
      const share = eased(seconds, -0.4, 3)
      const level = levelOnTerraceSteps(mix(8.05, 9.5, share))
      const turned = mix(0.6, 0.35, share)
      look(camera, { from: [6.75, level + 0.42, 6.38], to: [6.75 + Math.cos(turned) * 2.6, level + 0.34, 6.38 - Math.sin(turned) * 2.6], focalLength: 50, aperture: 0.4, focusDistance: mix(1.9, 2.95, share) })
    },
  },
]
