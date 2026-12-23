import { Vector3 } from 'three'
import type { DirectionalLight } from 'three'

const SILHOUETTE = (
  [
    [44, -13, 40],
    [44, -8, 30],
    [44, 7, 20],
    [44, 16, 8],
    [44, 23, -14],
    [44, 25, -26],
    [44, 21, -40],
    [44, -13, -40],
    [-44, -13, 40],
    [-44, -8, 30],
    [-44, 3, 20],
    [-44, 10, -2],
    [-44, 18, -20],
    [-44, 17, -40],
    [-44, -13, -40],
    [-19, 29, -40],
    [-7, 33, -40],
    [17, 30, -34],
    [6, 30, -13],
  ] as const
).map(([x, y, z]) => new Vector3(x, y, z))

const MARGIN = 0.6
const right = new Vector3()
const upward = new Vector3()
const worldUp = new Vector3(0, 1, 0)

export function fitSunShadow(light: DirectionalLight, sunDirection: Vector3) {
  right.crossVectors(worldUp, sunDirection).normalize()
  upward.crossVectors(sunDirection, right)
  const { camera } = light.shadow
  camera.left = camera.bottom = camera.near = Infinity
  camera.right = camera.top = camera.far = -Infinity
  for (const corner of SILHOUETTE) {
    const sideways = corner.dot(right) - light.position.dot(right)
    const height = corner.dot(upward) - light.position.dot(upward)
    const depth = light.position.dot(sunDirection) - corner.dot(sunDirection)
    camera.left = Math.min(camera.left, sideways - MARGIN)
    camera.right = Math.max(camera.right, sideways + MARGIN)
    camera.bottom = Math.min(camera.bottom, height - MARGIN)
    camera.top = Math.max(camera.top, height + MARGIN)
    camera.near = Math.min(camera.near, depth - MARGIN)
    camera.far = Math.max(camera.far, depth + MARGIN)
  }
  camera.updateProjectionMatrix()
}
