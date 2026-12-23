import type { BufferGeometry, Vector3 } from 'three'
import type { Rgb } from './colour'
import type { PetalSpec } from './petalSpec'
import type { Random } from './random'

export type SolidFinish = 'plain' | 'stem' | 'paper' | 'satin' | 'card'

export interface SolidPart {
  geometry: BufferGeometry
  colour: Rgb | ((position: Vector3, normal: Vector3, u: number, v: number) => Rgb)
  budPosition?: (position: Vector3, u: number, v: number) => Vector3
  finish: SolidFinish
  translucency: number
  gloss: number
  sheen: number
}

export interface DewDrop {
  petal: number
  across: number
  along: number
  size: number
}

export interface FlowerModel {
  petals: PetalSpec[]
  solids: SolidPart[]
  dew: DewDrop[]
  touchRadius: number
  touchHeight: number
}

export type FlowerBuilder = (random: Random) => FlowerModel
