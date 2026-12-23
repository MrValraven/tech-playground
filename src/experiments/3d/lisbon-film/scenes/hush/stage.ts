import { Vector3 } from 'three'
import type { Vector3Tuple } from 'three'
import { TERRACE_LEVEL } from '../../../alfama-tram/terrain'
import type { Performer } from '../../cast/performer'
import type { CameraPose, CharacterRig, LightPlan } from '../../screenplay/shot'
import type { FilmWorld } from '../../stage/filmWorld'

export const EAST = Math.PI / 2
export const WEST = -Math.PI / 2
export const SOUTH = 0

export const SEAT = { x: 17.76, height: 6.4745, z: 4.4, heading: -0.22 }
export const PRINT_REST = { x: 17.44, height: 6.476, z: 4.47, turn: 0.2 }

export interface Mark {
  x: number
  z: number
  heading: number
}

export const GRACA_MARK: Mark = { x: 16.72, z: 4.98, heading: EAST - 0.3 }
export const CELESTE_MARK: Mark = { x: 18.05, z: 5.06, heading: WEST + 0.42 }

export const CELESTE_EYE_HEIGHT = TERRACE_LEVEL + 1.45
export const GRACA_EYE_HEIGHT = TERRACE_LEVEL + 1.56

export const eyesAbove = ({ x, z }: Mark, height: number) => new Vector3(x, height, z)

export function beside({ x, z, heading }: Mark, leftward: number, height: number, forward: number, target: Vector3) {
  const cosine = Math.cos(heading)
  const sine = Math.sin(heading)
  return target.set(x + cosine * leftward + sine * forward, TERRACE_LEVEL + height, z - sine * leftward + cosine * forward)
}

export const LANTERN_GLOW = '#ffc584'
export const WARM_AIR = '#ffd9b8'
const RIVER_AIR = '#8fa4e6'
const PALE_AIR = '#b9c8ff'

export interface SceneLamps {
  key: number
  fill: number
  rim: number
  reach?: number
  keyFrom?: Vector3Tuple
  fillFrom?: Vector3Tuple
  fillColor?: string
}

const RIVER_SIDE: Vector3Tuple = [0.3, 0.5, 2.4]
const FAR_SIDE: Vector3Tuple = [-1.35, 0.95, -0.55]

export function lampsOn(subject: Vector3, { key, fill, rim, reach, keyFrom = FAR_SIDE, fillFrom = RIVER_SIDE, fillColor = RIVER_AIR }: SceneLamps): CharacterRig {
  return {
    subject,
    reach,
    key: { from: keyFrom, strength: key, color: LANTERN_GLOW },
    fill: { from: fillFrom, strength: fill, color: fillColor },
    rim: { from: [1.1, 1.3, -1.2], strength: rim, color: PALE_AIR },
  }
}

const sharpest = new Vector3()

export function focusOnEyes(camera: CameraPose, performer: Performer) {
  camera.focusDistance = camera.position.distanceTo(performer.eyes(sharpest))
}

export function eveningLight(hour: number, rigIn: (world: FilmWorld, seconds: number, camera: CameraPose) => CharacterRig) {
  return (seconds: number, world: FilmWorld, camera: CameraPose): LightPlan => ({ hour, saturation: 0.94, rig: rigIn(world, seconds, camera) })
}
