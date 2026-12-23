import type { Matrix4 } from 'three'
import type { Rgb } from './colour'

export interface PetalPose {
  lean: number
  bend: number
  tipCurl: number
  cup: number
  edgeRoll: number
  radius: number
  height: number
  scale: number
  wrap: number
  swirl: number
  twist: number
  ruffle: number
}

export interface PetalForm {
  length: number
  halfWidth: number
  claw: number
  widest: number
  tipRound: number
  notch: number
  taper: number
  point: number
  ruffleDepth: number
  ruffleCount: number
  unevenness: number
  crease: number
  skew: number
}

export interface PetalSkin {
  base: Rgb
  body: Rgb
  edge: Rgb
  back: Rgb
  baseReach: number
  edgeWidth: number
  translucency: number
  gloss: number
  sheen: number
  veinStrength: number
  veinCount: number
  leafVeins: number
}

export type PetalDetail = 'broad' | 'fine' | 'medium' | 'small'

export interface PetalSpec {
  azimuth: number
  opensAt: number
  opensFor: number
  seed: number
  bud: PetalPose
  open: PetalPose
  form: PetalForm
  skin: PetalSkin
  detail: PetalDetail
  stand?: Matrix4
}

const RESTING_POSE: PetalPose = {
  lean: 0,
  bend: 0,
  tipCurl: 0,
  cup: 0.5,
  edgeRoll: 0,
  radius: 0,
  height: 0,
  scale: 1,
  wrap: 0,
  swirl: 0,
  twist: 0,
  ruffle: 1,
}

const PLAIN_FORM: PetalForm = {
  length: 0.4,
  halfWidth: 0.2,
  claw: 0.3,
  widest: 0.62,
  tipRound: 0.05,
  notch: 0,
  taper: 0.97,
  point: 0,
  ruffleDepth: 0.03,
  ruffleCount: 4,
  unevenness: 0.03,
  crease: 0,
  skew: 0,
}

export function pose(changes: Partial<PetalPose>): PetalPose {
  return { ...RESTING_POSE, ...changes }
}

export function form(changes: Partial<PetalForm>): PetalForm {
  return { ...PLAIN_FORM, ...changes }
}

export function skin(colours: Pick<PetalSkin, 'base' | 'body' | 'edge' | 'back'> & Partial<PetalSkin>): PetalSkin {
  return {
    baseReach: 0.35,
    edgeWidth: 0.25,
    translucency: 0.7,
    gloss: 0.3,
    sheen: 0.4,
    veinStrength: 0.35,
    veinCount: 9,
    leafVeins: 0,
    ...colours,
  }
}
