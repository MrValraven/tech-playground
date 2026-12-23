import { findEdges } from './clothMesh'
import type { ClothMesh } from './clothMesh'

const RANK_COUNT = 512
const RANKS_PER_UNIT = 32

export interface LinkSet {
  firsts: Int32Array
  seconds: Int32Array
  lengths: Float32Array
  softness: Float32Array
}

export interface ClothLinks {
  threads: LinkSet
  shears: LinkSet
  bends: LinkSet
}

interface LinkDraft {
  first: number
  second: number
  length: number
  softness: number
}

function packLinks(drafts: LinkDraft[], order: Float32Array): LinkSet {
  const rankOf = (draft: LinkDraft) => Math.min(Math.floor((order[draft.first] + order[draft.second]) * RANKS_PER_UNIT), RANK_COUNT - 1)
  const starts = new Int32Array(RANK_COUNT + 1)
  for (const draft of drafts) starts[rankOf(draft) + 1]++
  for (let rank = 0; rank < RANK_COUNT; rank++) starts[rank + 1] += starts[rank]
  const packed: LinkSet = {
    firsts: new Int32Array(drafts.length),
    seconds: new Int32Array(drafts.length),
    lengths: new Float32Array(drafts.length),
    softness: new Float32Array(drafts.length),
  }
  for (const draft of drafts) {
    const slot = starts[rankOf(draft)]++
    packed.firsts[slot] = draft.first * 3
    packed.seconds[slot] = draft.second * 3
    packed.lengths[slot] = draft.length
    packed.softness[slot] = draft.softness
  }
  return packed
}

export type FabricReading = (panel: number, across: number, along: number) => number
export type FabricGrowth = (panel: number, across: number, along: number, isAlong: boolean) => number

export interface LinkSoftness {
  shear: number
  bendAt: FabricReading
}

export function linkCloth(mesh: ClothMesh, order: Float32Array, softness: LinkSoftness, growthAt: FabricGrowth): ClothLinks {
  const { quads, sheetQuads, sheetPatterns, sheetRests, quadPanels } = mesh
  const pointCount = mesh.positions.length / 3
  const edges = findEdges(quads, pointCount)
  const edgeCount = edges.starts.length
  const lengthSums = new Float32Array(edgeCount)
  const lengthCounts = new Uint8Array(edgeCount)
  const patternGap = (first: number, second: number, panel: number) => {
    const across = (sheetPatterns[first * 2] + sheetPatterns[second * 2]) / 2
    const along = (sheetPatterns[first * 2 + 1] + sheetPatterns[second * 2 + 1]) / 2
    const length = Math.hypot(
      sheetRests[first * 3] - sheetRests[second * 3],
      sheetRests[first * 3 + 1] - sheetRests[second * 3 + 1],
      sheetRests[first * 3 + 2] - sheetRests[second * 3 + 2],
    )
    const acrossGap = sheetPatterns[first * 2] - sheetPatterns[second * 2]
    const alongGap = sheetPatterns[first * 2 + 1] - sheetPatterns[second * 2 + 1]
    const alongShare = (alongGap * alongGap) / (acrossGap * acrossGap + alongGap * alongGap)
    return length * (growthAt(panel, across, along, false) * (1 - alongShare) + growthAt(panel, across, along, true) * alongShare)
  }
  const shears: LinkDraft[] = []
  for (let corner = 0; corner < quads.length; corner++) {
    const quad = corner >> 2
    const after = quad * 4 + ((corner + 1) & 3)
    const edge = edges.quadEdges[corner]
    lengthSums[edge] += patternGap(sheetQuads[corner], sheetQuads[after], quadPanels[quad])
    lengthCounts[edge]++
    if ((corner & 3) < 2) {
      const across = corner + 2
      shears.push({
        first: quads[corner],
        second: quads[across],
        length: patternGap(sheetQuads[corner], sheetQuads[across], quadPanels[quad]),
        softness: softness.shear,
      })
    }
  }
  const threads: LinkDraft[] = []
  const incidentEdges: number[][] = Array.from({ length: pointCount }, () => [])
  for (let edge = 0; edge < edgeCount; edge++) {
    threads.push({
      first: edges.starts[edge],
      second: edges.ends[edge],
      length: lengthSums[edge] / lengthCounts[edge],
      softness: 0,
    })
    incidentEdges[edges.starts[edge]].push(edge)
    incidentEdges[edges.ends[edge]].push(edge)
  }
  const isSharingQuad = (one: number, other: number) => {
    const firstQuad = edges.firstQuads[one]
    const secondQuad = edges.secondQuads[one]
    return (
      firstQuad === edges.firstQuads[other] ||
      firstQuad === edges.secondQuads[other] ||
      (secondQuad >= 0 && (secondQuad === edges.firstQuads[other] || secondQuad === edges.secondQuads[other]))
    )
  }
  const pointSheets = new Int32Array(pointCount)
  for (let corner = 0; corner < quads.length; corner++) pointSheets[quads[corner]] = sheetQuads[corner]
  const bends: LinkDraft[] = []
  for (let point = 0; point < pointCount; point++) {
    const around = incidentEdges[point]
    const sheetPoint = pointSheets[point] * 2
    const bendSoftness = softness.bendAt(
      quadPanels[edges.firstQuads[around[0]]],
      sheetPatterns[sheetPoint],
      sheetPatterns[sheetPoint + 1],
    )
    for (let one = 0; one < around.length; one++) {
      for (let other = one + 1; other < around.length; other++) {
        if (isSharingQuad(around[one], around[other])) continue
        const farEnd = (edge: number) => (edges.starts[edge] === point ? edges.ends[edge] : edges.starts[edge])
        bends.push({
          first: farEnd(around[one]),
          second: farEnd(around[other]),
          length: threads[around[one]].length + threads[around[other]].length,
          softness: bendSoftness,
        })
      }
    }
  }
  return { threads: packLinks(threads, order), shears: packLinks(shears, order), bends: packLinks(bends, order) }
}

export function projectLinks(positions: Float32Array, weights: Float32Array, links: LinkSet, inverseTimeSquared: number) {
  const { firsts, seconds, lengths, softness } = links
  for (let link = 0; link < firsts.length; link++) {
    const first = firsts[link]
    const second = seconds[link]
    const firstWeight = weights[first]
    const secondWeight = weights[second]
    const totalWeight = firstWeight + secondWeight + softness[link] * inverseTimeSquared
    if (totalWeight === 0) continue
    const gapX = positions[second] - positions[first]
    const gapY = positions[second + 1] - positions[first + 1]
    const gapZ = positions[second + 2] - positions[first + 2]
    const distance = Math.sqrt(gapX * gapX + gapY * gapY + gapZ * gapZ) + 1e-9
    const pull = (distance - lengths[link]) / (distance * totalWeight)
    const firstPull = pull * firstWeight
    const secondPull = pull * secondWeight
    positions[first] += gapX * firstPull
    positions[first + 1] += gapY * firstPull
    positions[first + 2] += gapZ * firstPull
    positions[second] -= gapX * secondPull
    positions[second + 1] -= gapY * secondPull
    positions[second + 2] -= gapZ * secondPull
  }
}
