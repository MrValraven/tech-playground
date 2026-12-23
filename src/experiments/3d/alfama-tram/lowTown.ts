import { SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { buildRailing } from './district'
import type { District } from './district'
import { block, placeAt } from './geometryKit'
import { sampleRange } from './loft'
import { STAIR, stairRight } from './riverside/quayPlan'
import { FRONT_LANE, LOW_TOWN, PLINTH, QUAY_EDGE, RIVER_BED } from './terrain'

const ROAD = { from: 22, to: 26.5 }
const WIDTH = PLINTH.right - PLINTH.left
const PATIO_EDGE = 14.6

function layLowGround({ parts }: District) {
  const slab = (finish: 'cobbleGround' | 'waves' | 'border' | 'stone', from: number, to: number, left = PLINTH.left, right = PLINTH.right, lift = 0) =>
    parts.add(finish, block(right - left, 0.3, to - from, (left + right) / 2, LOW_TOWN - 0.15 + lift, (from + to) / 2))
  slab('cobbleGround', ROAD.from, ROAD.to)
  slab('waves', ROAD.to, QUAY_EDGE - 0.5)
  slab('stone', QUAY_EDGE - 0.5, QUAY_EDGE + 0.06, PLINTH.left, PLINTH.right, 0.02)
  slab('border', 12, ROAD.from, PLINTH.left, -14.1)
  slab('waves', 12, ROAD.from, -14.1, 10)
  slab('border', 12, ROAD.from, 10, PLINTH.right)
  for (const z of [ROAD.from - 0.1, ROAD.to + 0.1]) slab('stone', z - 0.12, z + 0.12, PLINTH.left, PLINTH.right, 0.025)
  parts.add('stone', block(WIDTH, 0.3, 10, 0, RIVER_BED - 0.15, 35), { color: '#6e7a6c' })
}

function buildQuayWall({ parts }: District) {
  const height = LOW_TOWN - RIVER_BED
  parts.add('stone', block(WIDTH, height, 0.4, 0, RIVER_BED + height / 2, QUAY_EDGE - 0.2), { color: '#d8cbb2' })
  for (const x of sampleRange(PLINTH.left + 2, PLINTH.right - 2, 6)) {
    parts.add('stone', block(0.7, height - 0.3, 0.22, x, RIVER_BED + height / 2 - 0.15, QUAY_EDGE + 0.05), { color: '#cbbd9f' })
    const ringX = x + 1.6
    if (ringX > STAIR.left - 0.4 && ringX < stairRight + 0.4) continue
    parts.add('iron', new TorusGeometry(0.2, 0.035, 6, 14), { frame: placeAt(ringX, LOW_TOWN - 0.7, QUAY_EDGE + 0.05) })
  }
}

function buildPatioEdge(district: District) {
  const { parts } = district
  const { patioLevel } = FRONT_LANE
  const left = 21.4
  buildRailing(district, new Vector3(left + 0.1, patioLevel, 12.1), new Vector3(left + 0.1, patioLevel, 12.35), 1, false)
  for (const x of sampleRange(left + 0.2, PLINTH.right - 0.2, 4.45)) {
    parts.add('stone', block(0.34, 1.1, 0.34, x, patioLevel + 0.55, PATIO_EDGE - 0.2))
    parts.add('stone', new SphereGeometry(0.19, 14, 10).translate(x, patioLevel + 1.26, PATIO_EDGE - 0.2))
  }
  buildRailing(district, new Vector3(left + 0.3, patioLevel, PATIO_EDGE - 0.2), new Vector3(PLINTH.right - 0.3, patioLevel, PATIO_EDGE - 0.2), 0.95, false)
}

export function buildLowTown(district: District) {
  layLowGround(district)
  buildQuayWall(district)
  buildPatioEdge(district)
}
