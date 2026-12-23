import { createBodySurface } from '../../../../components/portrait/jewellery/bodySurface'
import { bump, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import { clothedBodyField } from '../sculpt/bodyShape'
import { skinField } from '../sculpt/figureField'

function topLift(x: number, y: number) {
  const neckline = -2.54 + 0.65 * x * x
  const cover = smoothstep(neckline + 0.03, neckline - 0.05, y)
  const spanned = 0.02 * bump(x, 0, 0.13) * smoothstep(-2.85, -3.1, y)
  const loosened = 0.017 * smoothstep(-3.4, -3.65, y)
  return cover * (0.038 + spanned + loosened)
}

function dressedChestField(x: number, y: number, z: number) {
  if (y > -1.9) return skinField(x, y, z)
  const cloth = clothedBodyField(x, y, z) - topLift(x, y)
  return y < -2.9 ? cloth : Math.min(skinField(x, y, z), cloth)
}

export const painterSurface = createBodySurface(dressedChestField)
export const { restingField, restingNormal } = painterSurface
