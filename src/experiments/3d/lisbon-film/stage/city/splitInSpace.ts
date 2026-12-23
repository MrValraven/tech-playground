import type { ChunkSize } from './chunkSizes'

const AXES = [0, 1, 2] as const

interface Spread {
  axis: number
  middle: number
  longestSide: number
}

function measureSpread(centers: Float32Array, members: Uint32Array): Spread {
  const spread: Spread = { axis: 0, middle: 0, longestSide: 0 }
  for (const axis of AXES) {
    let lowest = Infinity
    let highest = -Infinity
    let sum = 0
    for (const member of members) {
      const place = centers[member * 3 + axis]
      lowest = Math.min(lowest, place)
      highest = Math.max(highest, place)
      sum += place
    }
    if (highest - lowest <= spread.longestSide) continue
    spread.axis = axis
    spread.middle = sum / members.length
    spread.longestSide = highest - lowest
  }
  return spread
}

function gatherLowerHalf(centers: Float32Array, members: Uint32Array, { axis, middle }: Spread) {
  let lowerCount = 0
  for (let index = 0; index < members.length; index++) {
    const member = members[index]
    if (centers[member * 3 + axis] >= middle) continue
    members[index] = members[lowerCount]
    members[lowerCount] = member
    lowerCount += 1
  }
  return lowerCount
}

export function splitInSpace(centers: Float32Array, trianglesEach: number, { mostTriangles, shortestSide }: ChunkSize) {
  const chunks: Uint32Array[] = []
  const split = (members: Uint32Array) => {
    if (members.length * trianglesEach > mostTriangles) {
      const spread = measureSpread(centers, members)
      if (spread.longestSide > shortestSide) {
        const lowerCount = gatherLowerHalf(centers, members, spread)
        split(members.subarray(0, lowerCount))
        split(members.subarray(lowerCount))
        return
      }
    }
    chunks.push(members.sort())
  }
  split(Uint32Array.from({ length: centers.length / 3 }, (_, member) => member))
  return chunks
}
