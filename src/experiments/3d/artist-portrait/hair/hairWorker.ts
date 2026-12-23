import { bakeOcclusion } from '../../../../components/portrait/hair/occlusion'
import { createRestField } from '../../../../components/portrait/hair/restField'
import { buildScalpCap } from '../../../../components/portrait/hair/scalpCap'
import type { ScalpCap } from '../../../../components/portrait/hair/scalpCap'
import type { StrandSet } from '../../../../components/portrait/hair/strandSet'
import { smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import { createRandom } from '../../../../components/portrait/sculpt/random'
import { deliverWork } from '../../../../components/portrait/workshop/workerTask'
import { OCCLUSION_GRID, REST_GRID, figureDistance } from './hairSpace'
import { drapeWisp, growLock } from './lockGrowth'
import { LOWEST_ELEVATION, hairlineDepth, headField, surveyScalp } from './scalp'
import { growShortHairs, plantLockRoots, weaveStrands } from './strands'
import { WISP_PATHS } from './wispPaths'

export interface GroomedHair {
  long: StrandSet
  loose: StrandSet
  short: StrandSet
  cap: ScalpCap
}

const LOCKS = 380
const LONG_STRANDS = 6700
const LOOSE_STRANDS = 760
const LONG_POINTS = 41
const SHORT_STRANDS = 2300
const SHORT_POINTS = 8

function coverAt(x: number, y: number, z: number) {
  const depth = x > 0 && z > 0 ? Math.min(hairlineDepth(x, y, z), y - 0.06) : hairlineDepth(x, y, z)
  return smoothstep(-0.05, 0.24, depth) * (x > 0 && y < 0.24 ? smoothstep(-0.27, -0.36, z) + smoothstep(0, 0.06, z) : 1)
}

function groomHair(): GroomedHair {
  const random = createRandom(4127)
  const scalp = surveyScalp()
  const field = createRestField(figureDistance, REST_GRID)
  const locks = plantLockRoots(scalp, LOCKS, random).map(root => growLock(root, field, random))
  const wisps = WISP_PATHS.map(path => drapeWisp(path, field))
  const groom = { locks, wisps, scalp, field, random }
  const long = weaveStrands(groom, LONG_STRANDS, LONG_POINTS, false)
  const loose = weaveStrands(groom, LOOSE_STRANDS, LONG_POINTS, true)
  const short = growShortHairs(scalp, field, SHORT_STRANDS, SHORT_POINTS, random)
  bakeOcclusion([long, loose, short], field, OCCLUSION_GRID)
  const cap = buildScalpCap({ pointAt: scalp.pointAt, headField, coverAt, lowestElevation: LOWEST_ELEVATION })
  return { long, loose, short, cap }
}

deliverWork(groomHair())
