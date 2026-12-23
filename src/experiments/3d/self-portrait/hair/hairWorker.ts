import { bakeOcclusion } from '../../../../components/portrait/hair/occlusion'
import { createRestField } from '../../../../components/portrait/hair/restField'
import { buildScalpCap } from '../../../../components/portrait/hair/scalpCap'
import type { ScalpCap } from '../../../../components/portrait/hair/scalpCap'
import type { StrandSet } from '../../../../components/portrait/hair/strandSet'
import { smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import { createRandom } from '../../../../components/portrait/sculpt/random'
import { deliverWork } from '../../../../components/portrait/workshop/workerTask'
import { skinField } from '../sculpt/figureField'
import { growLock } from './lockGrowth'
import { HAIR_GRID, LOWEST_ELEVATION, headField, surveyScalp } from './scalpMap'
import { growEdgeHairs, plantRoots, weaveStrands } from './strandWeave'

export interface GroomedTop {
  long: StrandSet
  loose: StrandSet
  edge: StrandSet
  cap: ScalpCap
}

const LOCKS = 430
const LONG_STRANDS = 15200
const LOOSE_STRANDS = 1100
const LONG_POINTS = 17
const EDGE_STRANDS = 3800
const EDGE_POINTS = 8

function groomTop(): GroomedTop {
  const random = createRandom(9241)
  const scalp = surveyScalp()
  const field = createRestField(skinField, HAIR_GRID)
  const locks = plantRoots(scalp, LOCKS, random).map(({ place, depth }) => growLock(place, depth, field, random))
  const groom = { locks, scalp, field, random }
  const long = weaveStrands(groom, LONG_STRANDS, LONG_POINTS, false)
  const loose = weaveStrands(groom, LOOSE_STRANDS, LONG_POINTS, true)
  const edge = growEdgeHairs(scalp, field, EDGE_STRANDS, EDGE_POINTS, random)
  bakeOcclusion([long, loose, edge], field, HAIR_GRID)
  const coverAt = (x: number, y: number, z: number) => 0.98 * smoothstep(0.005, 0.16, scalp.depthInside(x, y, z))
  const cap = buildScalpCap({ pointAt: scalp.pointAt, headField, coverAt, lowestElevation: LOWEST_ELEVATION })
  return { long, loose, edge, cap }
}

deliverWork(groomTop())
