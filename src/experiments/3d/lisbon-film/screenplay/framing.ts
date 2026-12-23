import type { Vector3Tuple } from 'three'
import type { CameraPose } from './shot'
import { mix } from './easing'

export interface View {
  from: Vector3Tuple
  to: Vector3Tuple
  focalLength: number
  aperture?: number
  focusDistance?: number
}

export function look(camera: CameraPose, { from, to, focalLength, aperture = 0.5, focusDistance }: View) {
  camera.position.fromArray(from)
  camera.target.fromArray(to)
  camera.focalLength = focalLength
  camera.aperture = aperture
  camera.focusDistance = focusDistance ?? camera.position.distanceTo(camera.target)
}

const between = (from: Vector3Tuple, to: Vector3Tuple, share: number): Vector3Tuple => [
  mix(from[0], to[0], share),
  mix(from[1], to[1], share),
  mix(from[2], to[2], share),
]

export function move(camera: CameraPose, start: View, end: View, share: number) {
  look(camera, {
    from: between(start.from, end.from, share),
    to: between(start.to, end.to, share),
    focalLength: mix(start.focalLength, end.focalLength, share),
    aperture: mix(start.aperture ?? 0.5, end.aperture ?? 0.5, share),
  })
}
