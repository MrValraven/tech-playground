import { Color } from 'three'
import type { FacePlan } from '../plans/facePlan'
import { bell, clamp, createCurve, patch, smooth } from '../sculpt/forms'

export interface SkinPlace {
  side: number
  y: number
  z: number
  angle: number
  lip: number
  hollow: number
}

export function createComplexion(plan: FacePlan) {
  const { tones, eye, nose, cheek, mouth } = plan
  const [skin, warm, deep, lips, lipLine, lidShade, hairShade] = [tones.skin, tones.warm, tones.deep, tones.lips, tones.lipLine, tones.lidShade, tones.hairShade].map(tone => new Color(tone))
  const scalp = hairShade.clone().lerp(deep, 0.5)
  const hairlineAt = createCurve(plan.hairline)
  const nostril = new Color('#2a100c')
  const mixed = new Color()

  return {
    ear(openness: number, lobe: number) {
      return mixed.copy(skin).lerp(warm, 0.3 + 0.2 * lobe).lerp(deep, (1 - openness) * 0.6)
    },
    inside: new Color('#4a1a17'),
    tongue: new Color('#8a413b'),
    tooth: new Color('#e6dcc8'),
    rim: new Color(tones.skin).lerp(new Color('#c4756a'), 0.55),
    skinAt({ side, y, z, angle, lip, hollow }: SkinPlace) {
      const isFace = smooth(0, 0.12, z)
      const blush =
        0.52 * patch(side, y, cheek.x + 0.01, cheek.y - 0.008, 0.1, 0.075) +
        0.5 * patch(side, y, 0, 0.33, 0.05, 0.05) +
        0.2 * patch(side, y, nose.wingX, nose.wingY, 0.035) +
        0.25 * patch(side, y, 0, 0.06, 0.08, 0.05) +
        0.18 * patch(side, y, 0, 0.7, 0.2, 0.08)
      const socket = 0.42 * patch(side, y, eye.x - 0.02, eye.y + eye.upperHeight + 0.012, 0.085, 0.024) + 0.4 * patch(side, y, eye.x - 0.03, eye.y - eye.lowerHeight - 0.02, 0.07, 0.02)
      mixed.copy(skin).lerp(warm, clamp(blush * isFace))
      mixed.lerp(lidShade, clamp(socket * isFace))
      mixed.lerp(deep, clamp(hollow * 0.45, 0, 0.45))
      mixed.lerp(deep, 0.08 * smooth(0.06, -0.12, y))
      mixed.lerp(nostril, 0.85 * isFace * patch(side, y, nose.wingX * 0.56, nose.wingY - 0.019, nose.nostril * 0.8, nose.nostril * 0.5))
      if (lip > 0) {
        mixed.lerp(lips, lip * 0.86)
        mixed.lerp(lipLine, 0.75 * lip * Math.exp(-Math.abs(y - mouth.y) / 0.0045))
      }
      const line = hairlineAt(Math.abs(angle))
      return mixed.lerp(scalp, 0.75 * smooth(line - 0.012, line + 0.03, y) + 0.12 * bell(y, line - 0.02, 0.03))
    },
  }
}

export type Complexion = ReturnType<typeof createComplexion>
