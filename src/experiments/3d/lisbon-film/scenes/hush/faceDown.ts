import { Vector3 } from 'three'
import type { Performer } from '../../cast/performer'
import { eased, mix } from '../../screenplay/easing'
import { look, move } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { eveningLight, focusOnEyes, lampsOn, PRINT_REST, SEAT } from './stage'

export const MUSIC_BELOW = new Vector3(6, 2, 15)
export const PRINT_SPOT = new Vector3(PRINT_REST.x, PRINT_REST.height, PRINT_REST.z)

const PRINT_HALF_DEPTH = 0.045
const CARESS_ENDS = 0.8
const PAGE_TURNS = { from: 1.28, to: 2.3 }
const FACE_FROM = atBar(22, 3) - atBar(22)
const LISTENS_AT = FACE_FROM + 0.5

const YOUNG_GRACA = printPoint(-0.043, 0.008)

const eyes = new Vector3()
const fingers = new Vector3()
const thumb = new Vector3()
const aim = new Vector3()
const downward = new Vector3(0, -1, 0)
const thumbDown = new Vector3(-0.4, -1, 0)
const towardsKnee = new Vector3(-0.1, -0.2, 1)
const pointing = new Vector3(-0.35, -0.25, 0.9)

function printPoint(across: number, upward: number) {
  const cosine = Math.cos(PRINT_REST.turn)
  const sine = Math.sin(PRINT_REST.turn)
  return new Vector3(PRINT_REST.x + across * cosine - upward * sine, PRINT_REST.height, PRINT_REST.z - across * sine - upward * cosine)
}

export function sitWithPrint(celeste: Performer) {
  celeste.sitOn(SEAT.x, SEAT.height, SEAT.z, SEAT.heading)
  celeste.setBreath(0.7, 13)
}

function touchYoungGraca(celeste: Performer, seconds: number) {
  const above = 1 - eased(seconds, 0, 0.36)
  const stroke = eased(seconds, 0.36, CARESS_ENDS)
  celeste.setHand('right', 'open', 0.7, 0.3)
  celeste.turnPalm('right', thumbDown)
  celeste.pointFingers('right', towardsKnee)
  celeste.fingertip('right', thumb, 'thumb')
  celeste.palm('right', fingers).sub(thumb).add(YOUNG_GRACA)
  fingers.x += mix(0, 0.01, stroke) - above * 0.03
  fingers.y += 0.006 + above * 0.02
  celeste.reachTo('right', fingers, 0.4, 'palm')
}

function turnPrintOver(celeste: Performer, seconds: number) {
  const share = eased(seconds, PAGE_TURNS.from, PAGE_TURNS.to)
  const angle = share * Math.PI
  const settled = eased(seconds, PAGE_TURNS.to, PAGE_TURNS.to + 0.45)
  const edge = -Math.cos(angle) * PRINT_HALF_DEPTH
  fingers.set(PRINT_SPOT.x + 0.01, PRINT_SPOT.y + Math.sin(angle) * PRINT_HALF_DEPTH * 2 + mix(0.004, 0.016, settled), PRINT_SPOT.z + mix(edge, 0, settled))
  celeste.setHand('right', settled > 0 ? 'flat' : 'pinch', 1, 0.26)
  celeste.reachTo('right', fingers, 0.3, settled > 0 ? 'palm' : 'grasp')
  const tucked = 0.25 * (1 - share)
  celeste.turnPalm('right', settled > 0 ? downward : aim.set(0, -Math.cos(tucked), Math.sin(tucked)))
  celeste.pointFingers('right', settled > 0 ? pointing : aim.set(-0.2, Math.sin(tucked), Math.cos(tucked)))
  return share
}

function feel(celeste: Performer, seconds: number) {
  const isListening = seconds > LISTENS_AT
  celeste.lookAt(isListening ? MUSIC_BELOW : PRINT_SPOT, isListening ? 0.5 : 0.8)
  celeste.tiltHead(isListening ? 0.1 : -0.06, isListening ? 0.9 : 0.6)
  celeste.closeEyes(isListening ? 0 : 0.12, 0.5)
  if (isListening) celeste.express({ sorrow: 0, wonder: 0.4, browLift: 0.12, smile: 0.12 }, 0.8)
}

export const faceDown: Shot = {
  name: 'faceDown',
  from: atBar(22),
  to: atBar(23),
  prerollSeconds: 1.2,
  light: eveningLight(20.62, ({ celeste }) => lampsOn(celeste.eyes(eyes), { key: 1.9, fill: 0.7, rim: 1.4 })),
  begin({ celeste, photograph }) {
    sitWithPrint(celeste)
    celeste.express({ sorrow: 0.35, smile: 0.12 }, 0.01)
    photograph.layOn(PRINT_REST.x, PRINT_REST.height, PRINT_REST.z, PRINT_REST.turn)
  },
  act({ celeste, photograph }, seconds) {
    if (seconds < CARESS_ENDS) touchYoungGraca(celeste, seconds)
    else photograph.turnFace(turnPrintOver(celeste, seconds))
    feel(celeste, seconds)
  },
  frame(camera, seconds, { celeste }) {
    if (seconds < FACE_FROM) {
      look(camera, { from: [17.33, 7.55, 5.35], to: [17.43, 6.5, 4.48], focalLength: 115, aperture: 0.4 })
      return
    }
    move(
      camera,
      { from: [17.22, 7.42, 6.55], to: [17.68, 7.15, 4.45], focalLength: 70, aperture: 0.5 },
      { from: [17.27, 7.41, 6.4], to: [17.68, 7.16, 4.45], focalLength: 70, aperture: 0.5 },
      eased(seconds, FACE_FROM - 0.5, 4.2)
    )
    focusOnEyes(camera, celeste)
  },
}
