import type { Look } from '../../alfama-tram/people/look'
import { createPhysique } from '../../alfama-tram/people/physique'

export type LeadName = 'celeste' | 'graca'

export interface LeadLook extends Look {
  name: LeadName
}

export const celestePhysique = createPhysique({ height: 1.6, girth: 1.06, belly: 0.1, headShare: 1.03, isCurvy: true, stoop: 0.05 })
export const gracaPhysique = { ...createPhysique({ height: 1.7, girth: 1.08, belly: 0.12, headShare: 1, isCurvy: true, stoop: 0.02 }), shoulderSpread: 0.129 }

export const celesteLook: LeadLook = {
  name: 'celeste',
  skin: '#d8a27c',
  lips: '#a9584c',
  hair: { style: 'bun', color: '#d9d6cf' },
  brows: '#9a938a',
  top: { color: '#2f7f7a', fabric: 'knit', trim: '#276c68', sleeves: 'long', isLoose: true },
  lower: { kind: 'skirt', color: '#efe6d2', trim: '#6d8fb4', fabric: 'blossom', hem: 0.36 },
  shoes: { color: '#1d1f23', sole: '#111111' },
  hasGlasses: false,
}

export const gracaLook: LeadLook = {
  name: 'graca',
  skin: '#6d4129',
  lips: '#6d3730',
  hair: { style: 'curls', color: '#8f8a84' },
  brows: '#5c554f',
  top: { color: '#c3d5e6', sleeves: 'long', isLoose: false },
  coat: { color: '#22314f', hem: 0.74 },
  lower: { kind: 'trousers', color: '#565c66', hem: 0.09 },
  shoes: { color: '#1b1a1f', sole: '#0f0f10' },
  headwear: { kind: 'flatCap', color: '#22314f' },
  hasGlasses: false,
}
