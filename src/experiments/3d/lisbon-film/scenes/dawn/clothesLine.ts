import { Matrix4, Vector3 } from 'three'
import { TERRACE_LEVEL } from '../../../alfama-tram/terrain'
import type { Capsule } from '../../cast/performer'
import { eased, mix } from '../../screenplay/easing'
import { move } from '../../screenplay/framing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { LINE } from '../../set/terrace'
import { swayJacket } from '../../set/terrace/jacketSway'

const SOUTH = 0
const PEG_CLOSES = 1.05
const PEG_HANDLE = 0.046
const HAND_STAYS = 3.25
const TOWARDS_JACKET = 0.05
const TIPTOE = 0.13
const SMOOTHING = { from: 1.95, to: 3.35 }

const corner = new Vector3()
const spot = new Vector3()
const palm = new Vector3()
const fingers = new Vector3()
const pegFrame = new Matrix4()
const towardRiver = new Vector3(0, 0, 1)
const upAndAcross = new Vector3(0.45, 1, 0.12)
const towardLine = new Vector3(0, 1, 0.45)
const downward = new Vector3(0, -1, 0)
const acrossWool = new Vector3(0.8, 0.5, 0.25)
const smoothingHand: Capsule = { name: 'smoothingHand', from: new Vector3(), to: new Vector3(), radius: 0.02 }

const cornerBeforePeg = (seconds: number, target: Vector3) => {
  const raised = eased(seconds, -0.9, 0.55)
  return target.set(LINE.left.x + mix(0.16, 0, raised), LINE.left.y - mix(0.3, 0, raised), LINE.left.z - mix(0.1, 0, raised))
}

export const hangShawl: Shot = {
  name: 'hangShawl',
  from: atBar(4),
  to: atBar(5),
  prerollSeconds: 1.4,
  light(_seconds, world) {
    return {
      hour: 6.3,
      sunDirection: [0.29, 0.068, 1],
      saturation: 1.08,
      rig: world && {
        subject: world.celeste.eyes(spot),
        fill: { from: [-1.4, 0.5, -1.6], strength: 0.7 },
        rim: { from: [1.1, 0.7, 1.2], strength: 2 },
      },
    }
  },
  begin({ celeste, shawl, terrace }) {
    terrace.setBasket('open')
    celeste.standAt(LINE.left.x + 0.05, TERRACE_LEVEL + TIPTOE, LINE.left.z - 0.33, SOUTH)
    celeste.lookAt(LINE.left, 0.8)
    shawl.setWind(0.05, 0, 0.7)
    shawl.hangBetween(cornerBeforePeg(-1.4, corner), LINE.right)
    shawl.avoid([...celeste.colliders, smoothingHand])
    celeste.setHand('left', 'pinch', 1, 0.1)
    celeste.setHand('right', 'pinch', 1, 0.1)
    celeste.pointFingers('left', upAndAcross)
    celeste.pointFingers('right', towardLine)
  },
  act({ celeste, shawl, terrace }, seconds) {
    celeste.standAt(LINE.left.x + 0.05, TERRACE_LEVEL + mix(TIPTOE, 0, eased(seconds, 1.3, 2.2)), LINE.left.z - 0.33, SOUTH)
    cornerBeforePeg(seconds, corner)
    shawl.holdCorner('left', corner)
    const pressed = eased(seconds, 0.35, 0.95)
    const pegLift = mix(0.09, 0, pressed)
    if (seconds < PEG_CLOSES) {
      pegFrame.makeTranslation(LINE.left.x - pegLift * 0.5, LINE.left.y + pegLift, LINE.left.z - pegLift * 0.8)
      terrace.carryPeg('left', pegFrame, 1 - eased(seconds, 0.8, PEG_CLOSES))
    } else terrace.slipPeg('left', 0)
    if (seconds < PEG_CLOSES + 0.2) {
      celeste.reachTo('left', spot.copy(corner).addScaledVector(downward, 0.05), 0.3)
      celeste.reachTo('right', spot.set(LINE.left.x - pegLift * 0.5, LINE.left.y + pegLift + PEG_HANDLE, LINE.left.z - pegLift * 0.8), 0.3)
    } else {
      const pressing = eased(seconds, 1.45, 2.05)
      const smoothed = eased(seconds, SMOOTHING.from, SMOOTHING.to)
      celeste.setHand('right', 'relaxed', 1, 0.5)
      celeste.pointFingers('right', null)
      celeste.reachTo('right', null, 1)
      celeste.setHand('left', 'flat', 1, 0.45)
      celeste.turnPalm('left', towardRiver)
      celeste.pointFingers('left', acrossWool)
      celeste.lookAt(celeste.palm('left', palm), 0.7)
      celeste.reachTo('left', spot.set(LINE.left.x + mix(0.2, 0.5, smoothed), LINE.left.y - mix(0.2, 0.52, smoothed), LINE.left.z + mix(-0.13, 0.015, pressing)), 0.4, 'palm')
    }
    if (seconds > HAND_STAYS) {
      celeste.tiltHead(0.13, 1.5)
      celeste.lean(0.035, 1.6)
      celeste.setBreath(0.5, 11)
    } else if (seconds > SMOOTHING.from) celeste.setBreath(1.9, 17)
    celeste.palm('left', smoothingHand.from)
    celeste.fingertip('left', fingers, 'middle')
    smoothingHand.to.copy(fingers)
  },
  frame(camera, seconds) {
    move(
      camera,
      { from: [9.12, 7.52, 3.95], to: [10.6, 7.5, 6.3], focalLength: 48, aperture: 0.3, focusDistance: 2.6 },
      { from: [9.2, 7.5, 4.1], to: [10.64, 7.47, 6.3], focalLength: 48, aperture: 0.3, focusDistance: 2.5 },
      eased(seconds, -1, 6)
    )
  },
}

export const newDawn: Shot = {
  name: 'newDawn',
  from: atBar(32),
  to: atBar(33),
  prerollSeconds: 1.5,
  light: seconds => ({
    hour: 6.3,
    sunDirection: [0.015, mix(0.016, 0.062, eased(seconds, -1.2, 3.8)), 1],
    saturation: 1.06,
  }),
  begin({ shawl, terrace }) {
    terrace.setHangingJacket(true)
    terrace.setBasket('away')
    shawl.hangBetween(LINE.left, LINE.right)
  },
  act({ shawl, terrace }, seconds) {
    const gust = eased(seconds, 1, 2.4) * (1 - eased(seconds, 2.6, 4.4))
    swayJacket(gust)
    shawl.setWind(mix(0.1, -1.5, gust), 0, mix(-0.9, -1.2, gust))
    for (const side of ['left', 'right'] as const) {
      terrace.pegSpot(side, corner)
      corner.x -= gust * TOWARDS_JACKET
      shawl.holdCorner(side, corner)
      terrace.carryPeg(side, pegFrame.makeTranslation(corner.x, corner.y, corner.z), 0)
    }
  },
  frame(camera, seconds) {
    move(
      camera,
      { from: [10.1, 7.42, 3.17], to: [10.34, 7.28, 6.3], focalLength: 29, aperture: 0.2 },
      { from: [10.1, 7.42, 3.22], to: [10.34, 7.28, 6.3], focalLength: 29, aperture: 0.2 },
      eased(seconds, -1.5, 6.5)
    )
    camera.fade = eased(seconds, 3.7, 4.7)
  },
}
