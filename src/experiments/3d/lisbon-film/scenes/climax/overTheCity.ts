import { Vector3 } from 'three'
import { eased, mix } from '../../screenplay/easing'
import type { LightPlan, Shot } from '../../screenplay/shot'
import { atBar } from '../../screenplay/timing'
import { courseAlong } from './course'

const GOLD: LightPlan = { hour: 18.75 }
const TAKES_OFF = -0.5
const GULL_DELAY = 0.12

const pastTheBellTower = courseAlong(
  [
    [41, 27, -10],
    [34, 27, -10],
    [27, 27, -10.3],
    [20, 26.2, -10.4],
    [13, 25.2, -10.4],
    [6.5, 24, -9.6],
    [0, 21.4, -6.8],
    [-6.5, 19, -2.5],
    [-13, 17.8, 3],
    [-20, 18, 9],
    [-27, 19, 15],
    [-34, 20, 21],
  ],
  -2.25,
  0.75
)

const shawlSpot = new Vector3()
const aheadOfShawl = new Vector3()

const overRoofs: Shot = {
  name: 'overRoofs',
  from: atBar(17),
  to: atBar(18),
  light: GOLD,
  begin({ shawl }) {
    shawl.setFlight({ pitch: 0.55, roll: 0.5, rollSwing: 0.6, billow: 1.3 })
    shawl.flyAlong((elapsed, target) => pastTheBellTower(elapsed + TAKES_OFF, target))
  },
  act({ shawl }, seconds) {
    shawl.setFlight({ pitch: mix(0.55, 1.05, eased(seconds, 1.5, 2.8)) })
  },
  frame(camera, seconds) {
    const share = eased(seconds, 0.2, 3.7)
    const fallenBehind = Math.sin(eased(seconds, 0.6, 4.4) * Math.PI)
    pastTheBellTower(seconds - GULL_DELAY, shawlSpot)
    camera.position.set(shawlSpot.x + mix(5, 3.7, share) + fallenBehind * 1.2, shawlSpot.y + mix(0.7, 1.2, share) + fallenBehind * 0.3, shawlSpot.z + mix(4.2, -2.6, share))
    pastTheBellTower(seconds, shawlSpot)
    pastTheBellTower(seconds + 0.45, aheadOfShawl)
    camera.target.lerpVectors(shawlSpot, aheadOfShawl, 0.4)
    camera.target.y += 0.3
    camera.focalLength = 28
    camera.focusDistance = camera.position.distanceTo(shawlSpot)
    camera.aperture = 0.15
  },
}

const outOverTheRiver = courseAlong(
  [
    [7.9, 31.7, 11.7],
    [1.8, 32, 16.6],
    [-4.1, 30.7, 22.4],
    [-9.9, 29.4, 29.1],
    [-15.9, 30, 36.6],
    [-22.2, 30.8, 44.6],
    [-28.7, 29.4, 53.3],
    [-35.8, 27.4, 62.5],
    [-44, 27.2, 71.9],
  ],
  -0.9,
  0.9
)

const wholeHill: Shot = {
  name: 'wholeHill',
  from: atBar(18),
  to: atBar(19),
  light: GOLD,
  begin({ shawl }) {
    shawl.setFlight({ pitch: 0.8, roll: 0.1, rollSwing: 0.6, billow: 2.8 })
    shawl.setPresence(1.25)
    shawl.flyAlong((elapsed, target) => outOverTheRiver(elapsed + TAKES_OFF, target))
  },
  frame(camera, seconds) {
    const share = eased(seconds, -1.4, 5.4)
    camera.position.set(mix(70, 74, share), mix(29, 33, share), mix(60, 64, share))
    camera.target.set(-50, 8, 8)
    camera.focalLength = 35
    camera.focusDistance = 85
    camera.aperture = 0
  },
}

export const overTheCityShots = [overRoofs, wholeHill]
