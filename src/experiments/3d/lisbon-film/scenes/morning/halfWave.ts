import { Vector3 } from 'three'
import type { Performer } from '../../cast/performer'

const SHAWL_EDGE = new Vector3(11.36, 7.13, 6.22)
const LOW_CHEST = new Vector3(11.31, 7.08, 5.5)
const PALM_HALF_TURNED = new Vector3(0.55, -0.75, -0.35)
const FINGERS_LIFTING = new Vector3(-0.4, 0.42, -0.6)
const BESIDE_THE_SHAWL = new Vector3(11.04, 6.92, 5.54)

const HAND_STARTS = 0.95
const EYES_FALL = 1.85
const HAND_RETREATS = 2

export function answerWithHalfAWave(celeste: Performer, gracaEyes: Vector3, seconds: number) {
  look(celeste, gracaEyes, seconds)
  feel(celeste, seconds)
  if (seconds < HAND_STARTS) return
  if (seconds < HAND_RETREATS) {
    celeste.setHand('left', 'cup', 0.8, 0.5)
    celeste.turnPalm('left', PALM_HALF_TURNED)
    celeste.pointFingers('left', FINGERS_LIFTING)
    celeste.reachTo('left', LOW_CHEST, 0.75, 'palm')
    return
  }
  celeste.turnPalm('left', null)
  celeste.pointFingers('left', null)
  celeste.setHand('left', 'pinch', 0.8, 0.5)
  celeste.reachTo('left', SHAWL_EDGE, 0.85, 'palm')
}

function look(celeste: Performer, gracaEyes: Vector3, seconds: number) {
  const isMeeting = seconds > 0.12 && seconds < EYES_FALL
  celeste.lookAt(isMeeting ? gracaEyes : BESIDE_THE_SHAWL, isMeeting ? 0.75 : 0.72)
  if (seconds > 0.35 && seconds < EYES_FALL) celeste.tiltHead(0.13, 0.9)
  if (seconds > EYES_FALL) {
    celeste.tiltHead(0.05, 1.2)
    celeste.lean(0.05, 1.4)
  }
  if (seconds > 2.4) celeste.closeEyes(0.22, 0.8)
}

function feel(celeste: Performer, seconds: number) {
  if (seconds < 0.4) celeste.express({ sorrow: 0.1 }, 0.5)
  else if (seconds < 1.6) celeste.express({ smile: 0.42, wonder: 0.18, browLift: 0.25, sorrow: 0 }, 0.75)
  else celeste.express({ smile: 0.06, wonder: 0, browLift: 0.12, sorrow: 0.42 }, 1)
}
