import { createFigure } from '../../../../components/portrait/sculpt/figure'
import { neckAndTorsoField } from './bodyShape'
import { TIAGO_FEATURES } from './tiagoFeatures'

export const { skinField, faceField, earField, projectToSkin, skinNormal, fromEarSpace, pointOnEar, lids, lips, sculptHead, growBrows, growLashes } = createFigure(
  TIAGO_FEATURES,
  neckAndTorsoField,
)
