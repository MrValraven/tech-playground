import type { OutfitName } from '../figure/palette'

export interface OutfitLook {
  ground: string
  lining: string
  liningStripe: string
  stripeStrength: number
  thread: string
  piping: string
  band: string
  bandStrength: number
  paintMasking: number
  wear: number
  sheen: string
  top: string
  trousers: string
  belt: string
}

export const OUTFIT_LOOKS: Record<OutfitName, OutfitLook> = {
  cutouts: {
    ground: '#1a2fa0',
    lining: '#d98a10',
    liningStripe: '#d98a10',
    stripeStrength: 0,
    thread: '#f0c46a',
    piping: '#e39a18',
    band: '#0f1a63',
    bandStrength: 1,
    paintMasking: 0,
    wear: 0.25,
    sheen: '#5f7be0',
    top: '#ffe0bd',
    trousers: '#262d42',
    belt: '#6b2c12',
  },
  garden: {
    ground: '#1c0d1f',
    lining: '#a63a16',
    liningStripe: '#a63a16',
    stripeStrength: 0,
    thread: '#c89a4a',
    piping: '#c2491f',
    band: '#5a1838',
    bandStrength: 1,
    paintMasking: 0,
    wear: 0.1,
    sheen: '#8a5a86',
    top: '#b4532c',
    trousers: '#33202f',
    belt: '#3a1c12',
  },
  smock: {
    ground: '#e6d5bd',
    lining: '#e9e0cc',
    liningStripe: '#2f4f8f',
    stripeStrength: 1,
    thread: '#8d7650',
    piping: '#3a5a98',
    band: '#c4b08c',
    bandStrength: 0,
    paintMasking: 1,
    wear: 1,
    sheen: '#e8d9ba',
    top: '#a8452a',
    trousers: '#2f3b58',
    belt: '#4a2614',
  },
}
