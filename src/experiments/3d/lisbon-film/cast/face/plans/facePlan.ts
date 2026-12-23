import type { CurveKnot } from '../sculpt/forms'

export type Stroke = readonly (readonly [x: number, y: number])[]

export interface Fold {
  path: Stroke
  width: number
  depth: number
  swell: number
}

export interface EyePlan {
  x: number
  y: number
  z: number
  radius: number
  irisRadius: number
  halfWidth: number
  tilt: number
  upperHeight: number
  lowerHeight: number
  peakShift: number
  hood: number
  pouch: number
  lash: number
}

export interface BrowPlan {
  height: readonly CurveKnot[]
  thickness: readonly CurveKnot[]
  from: number
  to: number
  count: number
  hairLength: number
  hairGirth: number
  color: string
  tip: string
}

export interface NosePlan {
  length: readonly CurveKnot[]
  girth: readonly CurveKnot[]
  wingX: number
  wingY: number
  wingSize: number
  wingLift: number
  tipBall: number
  nostril: number
}

export interface MouthPlan {
  y: number
  halfWidth: number
  upperHeight: number
  lowerHeight: number
  upperFullness: number
  lowerFullness: number
  cornerLift: number
}

export interface FacePlan {
  name: 'celeste' | 'graca'
  seed: number
  skull: { width: number; cheekWidth: number; jawWidth: number; squareness: number; chinDrop: number; neckWidth: number }
  eye: EyePlan
  brow: BrowPlan
  nose: NosePlan
  mouth: MouthPlan
  cheek: { x: number; y: number; radius: number; lift: number }
  chin: { radius: number; lift: number }
  jowl: number
  folds: readonly Fold[]
  hairline: readonly CurveKnot[]
  ear: { y: number; size: number; flare: number }
  finish: { roughness: number; reflection: number; shadowLight: number }
  tones: {
    skin: string
    warm: string
    deep: string
    lips: string
    lipLine: string
    lidShade: string
    hair: string
    hairShade: string
    hairLight: string
    irisInner: string
    irisOuter: string
    eyeWhite: string
    lash: string
    scatter: string
  }
}
