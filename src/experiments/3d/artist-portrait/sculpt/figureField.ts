import { createFigure } from '../../../../components/portrait/sculpt/figure'
import { neckAndTorsoField } from './bodyShape'
import { PAINTER_FEATURES } from './painterFeatures'

export const { skinField, faceField, skinNormal, fromEarSpace, pointOnEar, sculptHead, growBrows, growLashes } = createFigure(
  PAINTER_FEATURES,
  neckAndTorsoField,
)
