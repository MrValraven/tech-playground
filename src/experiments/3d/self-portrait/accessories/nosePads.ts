import { createPlate, placePart } from '../../../../components/portrait/jewellery/meshParts'
import { add, placementFrom, scaled } from '../../../../components/portrait/sculpt/vectors'
import type { Placement } from '../../../../components/portrait/sculpt/vectors'
import { skinNormal } from '../sculpt/figureField'
import { restingPlaceOfPad } from './glassesShape'

const PAD_HALF_THICKNESS = 0.0085

export function placeNosePad(): Placement {
  const skinPoint = restingPlaceOfPad()
  const outward = skinNormal(...skinPoint)
  return placementFrom(add(skinPoint, scaled(outward, PAD_HALF_THICKNESS + 0.0015)), [0.22, 1, 0.12], outward)
}

export function createNosePad() {
  const pad = createPlate({
    outlineAt: angle => {
      const upward = Math.sin(angle)
      return [Math.cos(angle) * 0.029 * (1 - 0.18 * upward), upward * 0.056]
    },
    halfThickness: PAD_HALF_THICKNESS,
    rim: 0.7,
    segments: 28,
    rings: 6,
  })
  return placePart(pad, placeNosePad())
}
