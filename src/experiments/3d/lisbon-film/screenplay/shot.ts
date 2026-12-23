import type { ColorRepresentation, Vector3, Vector3Tuple } from 'three'
import type { FilmWorld } from '../stage/filmWorld'

export interface CameraPose {
  position: Vector3
  target: Vector3
  focalLength: number
  focusDistance: number
  aperture: number
  fade: number
}

export interface RigLamp {
  from: Vector3Tuple | 'sun'
  strength: number
  color?: ColorRepresentation
}

export interface CharacterRig {
  subject: Vector3
  reach?: number
  key?: RigLamp
  fill?: RigLamp
  rim?: RigLamp
}

export interface LightPlan {
  hour: number
  sunDirection?: Vector3Tuple
  sunStrength?: number
  fillStrength?: number
  exposure?: number
  haze?: number
  saturation?: number
  warmth?: number
  rig?: CharacterRig
}

export interface Shot {
  name: string
  from: number
  to: number
  light: LightPlan | ((seconds: number, world: FilmWorld, camera: CameraPose) => LightPlan)
  prerollSeconds?: number
  begin?: (world: FilmWorld) => void
  act?: (world: FilmWorld, seconds: number, frameTime: number) => void
  frame: (camera: CameraPose, seconds: number, world: FilmWorld) => void
}
