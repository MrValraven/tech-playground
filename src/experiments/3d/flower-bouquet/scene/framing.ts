import { Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import { PROPORTIONS } from '../arranging/proportions'

const LOOK_HEIGHT = PROPORTIONS.topHeight * 0.53
const BASE_PITCH = 0.3

export function frameBouquet(camera: PerspectiveCamera, tilt: number) {
  const halfField = Math.tan((camera.fov * Math.PI) / 360)
  const forWidth = PROPORTIONS.halfWidth / (halfField * camera.aspect)
  const forHeight = (PROPORTIONS.topHeight * 0.56) / halfField
  const distance = Math.max(forWidth, forHeight) + 0.7
  const pitch = BASE_PITCH + tilt * (tilt > 0 ? 0.62 : 0.24)
  const target = new Vector3(0, LOOK_HEIGHT, 0)
  camera.position.set(0, Math.sin(pitch) * distance, Math.cos(pitch) * distance).add(target)
  camera.lookAt(target)
}
