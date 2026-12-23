import { findEdges } from '../../../../../components/portrait/cloth/clothMesh'
import type { ClothMesh } from '../../../../../components/portrait/cloth/clothMesh'

const SHRINK = 0.5
const GROW = -0.53

export function ironCloth({ positions, quads }: ClothMesh, rounds: number) {
  const pointCount = positions.length / 3
  const { starts, ends, secondQuads } = findEdges(quads, pointCount)
  const isRim = new Uint8Array(pointCount)
  starts.forEach((start, edge) => {
    if (secondQuads[edge] >= 0) return
    isRim[start] = 1
    isRim[ends[edge]] = 1
  })
  const sums = new Float32Array(positions.length)
  const counts = new Float32Array(pointCount)
  const smoothBy = (amount: number) => {
    sums.fill(0)
    counts.fill(0)
    starts.forEach((start, edge) => {
      const end = ends[edge]
      const isRimEdge = secondQuads[edge] < 0
      if (isRimEdge || !isRim[start]) {
        for (let axis = 0; axis < 3; axis++) sums[start * 3 + axis] += positions[end * 3 + axis]
        counts[start]++
      }
      if (isRimEdge || !isRim[end]) {
        for (let axis = 0; axis < 3; axis++) sums[end * 3 + axis] += positions[start * 3 + axis]
        counts[end]++
      }
    })
    for (let index = 0; index < positions.length; index++) {
      const count = counts[Math.floor(index / 3)]
      if (count > 0) positions[index] += (sums[index] / count - positions[index]) * amount
    }
  }
  for (let round = 0; round < rounds; round++) {
    smoothBy(SHRINK)
    smoothBy(GROW)
  }
}
