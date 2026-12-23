import { BufferAttribute, BufferGeometry, OctahedronGeometry } from 'three'
import type { RandomSource } from '../../../alfama-tram/random'
import { createRandom, randomBetween } from '../../../alfama-tram/random'
import { SIDE } from '../cloth/weave'

const KNOTS_PER_SIDE = 72
const STRANDS_PER_KNOT = 8
const STRANDS_IN_SHADOW = 3
const STRAND_STRIDE = 3
const FIRST_KNOT = 0.1
const SECOND_KNOT = 0.24
const DEPTHS = [0, FIRST_KNOT, 0.17, SECOND_KNOT, 0.36, 0.5, 0.64, 0.8, 1]
const CELLS = SIDE - 1

const smoothly = (share: number) => share * share * (3 - 2 * share)

interface StrandPlan {
  root: number
  firstKnot: number
  secondKnot: number
  tip: number
  length: number
  bow: number
}

function planStrand(random: RandomSource, knot: number, strand: number): StrandPlan {
  const share = (strand + 0.5) / STRANDS_PER_KNOT
  const isLeaningLeft = strand % 2 === 0
  const secondKnot = Math.min(KNOTS_PER_SIDE, Math.max(0, knot + (isLeaningLeft ? 0 : 1)))
  return {
    root: knot + share,
    firstKnot: knot + 0.5 + (share - 0.5) * 0.16,
    secondKnot: secondKnot + (share - 0.5) * 0.14,
    tip: secondKnot + randomBetween(random, -0.75, 0.75),
    length: randomBetween(random, 0.9, 1.04),
    bow: randomBetween(random, -0.3, 0.3),
  }
}

function placeAlong({ root, firstKnot, secondKnot, tip, bow }: StrandPlan, depth: number) {
  if (depth <= FIRST_KNOT) return root + (firstKnot - root) * smoothly(depth / FIRST_KNOT)
  if (depth <= SECOND_KNOT) {
    const share = (depth - FIRST_KNOT) / (SECOND_KNOT - FIRST_KNOT)
    return firstKnot + (secondKnot - firstKnot) * smoothly(share)
  }
  const share = (depth - SECOND_KNOT) / (1 - SECOND_KNOT)
  return secondKnot + (tip - secondKnot) * share ** 0.75 + Math.sin(share * Math.PI) * bow
}

export function createFringeGeometry() {
  const random = createRandom(1908)
  const spots: number[] = []
  const threads: number[] = []
  const indices: number[] = []
  const toCells = CELLS / KNOTS_PER_SIDE
  const knotShape = new OctahedronGeometry(1).getAttribute('position')

  const addStrand = (side: number, plan: StrandPlan) => {
    const tone = random()
    const first = spots.length / 3
    DEPTHS.forEach((depth, level) => {
      for (const edge of [-1, 1]) {
        spots.push(edge, 0, 0)
        threads.push(side, Math.min(CELLS, Math.max(0, placeAlong(plan, depth) * toCells)), depth > SECOND_KNOT ? SECOND_KNOT + (depth - SECOND_KNOT) * plan.length : depth, tone)
      }
      if (level === 0) return
      const corner = first + level * 2
      indices.push(corner - 2, corner - 1, corner, corner, corner - 1, corner + 1)
    })
  }

  for (let turn = 0; turn < STRANDS_PER_KNOT; turn++) {
    for (let place = 0; place < KNOTS_PER_SIDE * 4; place++) {
      addStrand(Math.floor(place / KNOTS_PER_SIDE), planStrand(random, place % KNOTS_PER_SIDE, (turn * STRAND_STRIDE) % STRANDS_PER_KNOT))
    }
  }
  for (let side = 0; side < 4; side++) {
    for (let knot = 0; knot <= KNOTS_PER_SIDE; knot++) {
      for (const [place, depth] of [
        [knot + 0.5, FIRST_KNOT],
        [knot, SECOND_KNOT],
      ]) {
        if (place > KNOTS_PER_SIDE) continue
        const first = spots.length / 3
        const tone = 2 + random()
        for (let index = 0; index < knotShape.count; index++) {
          spots.push(knotShape.getX(index), knotShape.getY(index), knotShape.getZ(index))
          threads.push(side, place * toCells, depth, tone)
          indices.push(first + index)
        }
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(spots.length).fill(1), 3))
  geometry.setAttribute('thread', new BufferAttribute(new Float32Array(threads), 4))
  geometry.setIndex(new BufferAttribute(new Uint32Array(indices), 1))
  const strandIndices = (DEPTHS.length - 1) * 6 * KNOTS_PER_SIDE * 4
  return { geometry, seen: { start: 0, count: indices.length }, cast: { start: 0, count: strandIndices * STRANDS_IN_SHADOW } }
}
