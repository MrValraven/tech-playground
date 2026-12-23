import { Vector3 } from 'three'
import { eased, mix, shareOf } from '../../screenplay/easing'
import type { Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { curveThrough } from './curve'

const cranePath = curveThrough([
  [-47, -8.1, 51],
  [-44.5, -5.4, 47.5],
  [-38, 4.6, 39.5],
  [-28.5, 12.6, 30.5],
  [-23, 14.2, 26.8],
])
const gazePath = curveThrough([
  [-4, -1.4, 16],
  [2, 2.4, 13],
  [9, 8.4, 10],
  [14, 13.2, 8.6],
  [15, 14, 8.4],
])
const HILLTOP = new Vector3(2, 17, -12)
const MOVE_BEGINS = -2.4
const MOVE_ENDS = 8.6

export const dawnRiver: Shot = {
  name: 'dawnRiver',
  from: 0,
  to: atBar(2),
  light(seconds) {
    const sunrise = eased(seconds, 0.4, 6.4)
    return {
      hour: 6.3,
      sunDirection: [1, mix(0.012, 0.074, sunrise), -0.02],
      sunStrength: mix(3.4, 7, sunrise),
      fillStrength: mix(1, 0.74, sunrise),
      saturation: 1.12,
      haze: 0.2,
      rig: {
        subject: HILLTOP,
        reach: mix(9, 19, sunrise),
        key: { from: [52, 9, 34], strength: mix(0, 4.2, eased(seconds, 0.6, 5.2)), color: '#ff9a62' },
      },
    }
  },
  frame(camera, seconds) {
    const share = eased(shareOf(seconds, MOVE_BEGINS, MOVE_ENDS))
    cranePath(share, camera.position)
    gazePath(share, camera.target)
    camera.focalLength = 28
    camera.aperture = 0
    camera.focusDistance = 40
  },
}
