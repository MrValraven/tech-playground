import { Color } from 'three'
import { METAL_TONES } from '../../../../components/portrait/jewellery/metalMaterial'
import type { MetalTone } from '../../../../components/portrait/jewellery/metalMaterial'
import type { MetalName } from '../figure/palette'

export const JEWEL_TONES: Record<MetalName, MetalTone> = {
  silver: { polished: new Color().setRGB(0.82, 0.81, 0.8), recessed: new Color().setRGB(0.035, 0.036, 0.042) },
  gold: METAL_TONES.gold,
  black: { polished: new Color().setRGB(0.115, 0.118, 0.13), recessed: new Color().setRGB(0.008, 0.008, 0.01) },
}

const COOL_GUNMETAL: MetalTone = { polished: new Color().setRGB(0.125, 0.118, 0.115), recessed: new Color().setRGB(0.006, 0.006, 0.007) }
const WARM_GUNMETAL: MetalTone = { polished: new Color().setRGB(0.18, 0.13, 0.085), recessed: new Color().setRGB(0.008, 0.006, 0.005) }

export const FRAME_TONES: Record<MetalName, MetalTone> = { silver: COOL_GUNMETAL, gold: WARM_GUNMETAL, black: COOL_GUNMETAL }
