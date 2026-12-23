import { createPhysique } from '../../../alfama-tram/people/physique'
import type { Physique } from '../../../alfama-tram/people/physique'
import type { FacePlan, NosePlan } from '../../cast/face/plans/facePlan'
import { celestePlan } from '../../cast/face/plans/celeste'
import { gracaPlan } from '../../cast/face/plans/graca'
import type { HandTones } from '../../cast/hands/handMesh'

export interface YoungLook {
  plan: FacePlan
  physique: Physique
  hands: HandTones
  hair: 'bun' | 'cloud'
  dress: { cloth: string; fabric: 'blossom' | 'poplin'; sash: string; sleeve: 'none' | 'puffed' }
}

const [celesteSmileLine] = celestePlan.folds
const [gracaSmileLine] = gracaPlan.folds
const smooth = { folds: 0.2, swell: 0.4 }

const shorterNose = ({ length, ...nose }: NosePlan, share: number): NosePlan => ({ ...nose, length: length.map(([height, reach]) => [height, reach * share] as const) })

const youngCelestePlan: FacePlan = {
  ...celestePlan,
  seed: 20,
  skull: { ...celestePlan.skull, cheekWidth: 1.02, jawWidth: 0.97, neckWidth: 1.02 },
  eye: { ...celestePlan.eye, upperHeight: 0.054, hood: 0.002, pouch: 0.001 },
  brow: {
    ...celestePlan.brow,
    to: 0.222,
    thickness: [[0.04, 0.007], [0.075, 0.012], [0.12, 0.0135], [0.18, 0.0105], [0.25, 0.006]],
    count: 230,
    hairGirth: 0.002,
    color: '#17100d',
    tip: '#2b1f1a',
  },
  nose: shorterNose(celestePlan.nose, 0.84),
  mouth: { ...celestePlan.mouth, halfWidth: 0.104, upperHeight: 0.028, lowerHeight: 0.034, upperFullness: 0.013, lowerFullness: 0.017, cornerLift: 0.004 },
  cheek: { ...celestePlan.cheek, lift: 0.016 },
  jowl: 0,
  folds: [{ ...celesteSmileLine, depth: celesteSmileLine.depth * smooth.folds, swell: celesteSmileLine.swell * smooth.swell }],
  tones: { ...celestePlan.tones, skin: '#c78f69', lips: '#96332f', hair: '#1b1411', hairShade: '#0a0706', hairLight: '#8a705c', lash: '#0c0706' },
}

const youngGracaPlan: FacePlan = {
  ...gracaPlan,
  seed: 21,
  skull: { ...gracaPlan.skull, cheekWidth: 1.03, jawWidth: 0.96, squareness: 2.15, neckWidth: 1.0 },
  eye: { ...gracaPlan.eye, radius: 0.098, irisRadius: 0.048, halfWidth: 0.09, upperHeight: 0.052, lowerHeight: 0.027, hood: 0.002, pouch: 0.001 },
  brow: {
    ...gracaPlan.brow,
    to: 0.232,
    height: [[0.04, 0.588], [0.09, 0.603], [0.15, 0.618], [0.21, 0.614], [0.275, 0.588]],
    thickness: [[0.04, 0.006], [0.075, 0.011], [0.12, 0.0125], [0.18, 0.01], [0.255, 0.0055]],
    count: 230,
    hairGirth: 0.002,
    color: '#0d0908',
    tip: '#1d1512',
  },
  mouth: { ...gracaPlan.mouth, halfWidth: 0.115, upperHeight: 0.036, lowerHeight: 0.043, upperFullness: 0.018, lowerFullness: 0.024, cornerLift: 0.005 },
  nose: shorterNose(gracaPlan.nose, 0.92),
  chin: { radius: 0.07, lift: 0.021 },
  cheek: { ...gracaPlan.cheek, lift: 0.018 },
  jowl: 0,
  folds: [{ ...gracaSmileLine, depth: gracaSmileLine.depth * smooth.folds, swell: gracaSmileLine.swell * smooth.swell }],
  tones: { ...gracaPlan.tones, skin: '#8d6150', lips: '#6f302e', hair: '#1a1412', hairShade: '#090605', hairLight: '#8b7567', lash: '#060302' },
}

export const youngCeleste: YoungLook = {
  plan: youngCelestePlan,
  physique: createPhysique({ height: 1.6, girth: 0.88, belly: 0, headShare: 1.04, isCurvy: true, stoop: 0 }),
  hands: { skin: youngCelestePlan.tones.skin, palm: '#dda98a', warm: youngCelestePlan.tones.warm, nail: '#dba088', boniness: 0 },
  hair: 'bun',
  dress: { cloth: '#ece2cf', fabric: 'blossom', sash: '#cfc4ae', sleeve: 'none' },
}

export const youngGraca: YoungLook = {
  plan: youngGracaPlan,
  physique: createPhysique({ height: 1.69, girth: 0.88, belly: 0, headShare: 1.02, isCurvy: true, stoop: 0 }),
  hands: { skin: youngGracaPlan.tones.skin, palm: '#b98a72', warm: youngGracaPlan.tones.warm, nail: '#a97762', boniness: 0 },
  hair: 'cloud',
  dress: { cloth: '#e9e3d6', fabric: 'poplin', sash: '#8d8a86', sleeve: 'puffed' },
}
