import { Vector3 } from 'three'
import { buildRailing } from './district'
import type { District } from './district'
import { block, placeAt } from './geometryKit'
import type { BufferGeometry } from 'three'
import { loftSections } from './loft'
import { landings, stairPath, stairways } from './stairways'
import type { Stairway } from './stairways'

const ALLEY_NAMES = new Set(['westAlley', 'middleAlley', 'eastAlley', 'westClimb', 'middleClimb', 'eastClimb', 'castleClimb'])
const PLASTER = '#f3ecdf'

function buildSteps({ parts }: District, stairway: Stairway) {
  const { name, axis, low, high, across, stepCount } = stairway
  const width = across[1] - across[0] + (ALLEY_NAMES.has(name) ? 0.8 : 0)
  const run = Math.abs(high.at - low.at) / stepCount
  const uphill = Math.sign(high.at - low.at)
  const foundation = low.level - 0.4
  const uphillInFrame = axis === 'x' ? uphill : -uphill
  const frame = placeAt(0, 0, 0, axis === 'x' ? 0 : Math.PI / 2)
  for (const { x, y, z } of stairPath(stairway)) {
    const along = axis === 'x' ? x : -z
    const sideways = axis === 'x' ? z : x
    parts.add('stone', block(run + 0.02, y - 0.03 - foundation, width, along, (y - 0.03 + foundation) / 2, sideways), { frame })
    parts.add('border', block(run, 0.03, width, along, y - 0.015, sideways), { frame })
    parts.add('stone', block(0.13, 0.09, width + 0.02, along - uphillInFrame * (run / 2 - 0.045), y - 0.04, sideways), { frame })
  }
}

function sideStringer({ axis, low, high }: Stairway, sideways: number, facing: number): BufferGeometry {
  const at = (along: number, height: number, outward: number) => {
    const reach = sideways + facing * outward
    return axis === 'x' ? new Vector3(along, height, reach) : new Vector3(reach, height, along)
  }
  const ends = high.at > low.at === (axis === 'x' ? facing > 0 : facing < 0) ? [low, high] : [high, low]
  return loftSections(
    ends.map(({ at: along, level }) => [
      at(along, level + 0.3, -0.24),
      at(along, level + 0.3, 0.08),
      at(along, level + 0.02, 0.08),
      at(along, level + 0.02, 0.02),
      at(along, low.level - 0.4, 0.02),
    ])
  )
}

function railStair(district: District, stairway: Stairway, sideways: number, facing: number) {
  const { axis, low, high } = stairway
  district.parts.add('plaster', sideStringer(stairway, sideways, facing), { color: PLASTER })
  const inset = sideways - facing * 0.08
  const [start, end] = [low, high].map(({ at, level }) =>
    axis === 'x' ? new Vector3(at, level + 0.3, inset) : new Vector3(inset, level + 0.3, at)
  )
  buildRailing(district, start, end, 0.86, false)
}

const openSides: { name: string; sides: ('low' | 'high')[] }[] = [
  { name: 'squareStairFoot', sides: ['low', 'high'] },
  { name: 'squareStairWest', sides: ['high'] },
  { name: 'squareStairEast', sides: ['high'] },
  { name: 'eastBecoFoot', sides: ['low'] },
  { name: 'westSteps', sides: ['low', 'high'] },
  { name: 'laneStairs', sides: ['high'] },
]

function layLandings({ parts }: District) {
  for (const { x, z, level } of landings) {
    const bottom = -8.6
    const width = x[1] - x[0]
    const depth = z[1] - z[0]
    const middle = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2] as const
    parts.add('plaster', block(width, level - 0.06 - bottom, depth, middle[0], (level - 0.06 + bottom) / 2, middle[1]), { color: PLASTER })
    parts.add('stone', block(width, 0.06, depth, middle[0], level - 0.06, middle[1]))
    parts.add('waves', block(width - 0.2, 0.04, depth - 0.2, middle[0], level - 0.018, middle[1]))
  }
}

export function buildStairs(district: District) {
  stairways.forEach(stairway => buildSteps(district, stairway))
  for (const { name, sides } of openSides) {
    const stairway = stairways.find(candidate => candidate.name === name)
    if (!stairway) continue
    for (const side of sides) {
      const facing = side === 'high' ? 1 : -1
      railStair(district, stairway, stairway.across[side === 'high' ? 1 : 0], facing)
    }
  }
  layLandings(district)
}
