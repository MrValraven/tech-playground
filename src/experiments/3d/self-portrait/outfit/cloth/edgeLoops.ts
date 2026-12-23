import { findEdges } from '../../../../../components/portrait/cloth/clothMesh'
import type { ClothMesh } from '../../../../../components/portrait/cloth/clothMesh'
import { mix } from '../../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../../components/portrait/sculpt/fieldMath'

export function traceEdgeLoops({ quads, positions }: Pick<ClothMesh, 'quads' | 'positions'>) {
  const edges = findEdges(quads, positions.length / 3)
  const nextPoints = new Map<number, number>()
  for (let corner = 0; corner < quads.length; corner++) {
    if (edges.secondQuads[edges.quadEdges[corner]] >= 0) continue
    nextPoints.set(quads[corner], quads[(corner & ~3) + ((corner + 1) & 3)])
  }
  const loops: number[][] = []
  const visited = new Set<number>()
  for (const start of nextPoints.keys()) {
    if (visited.has(start)) continue
    const loop: number[] = []
    let point: number | undefined = start
    while (point !== undefined && !visited.has(point)) {
      visited.add(point)
      loop.push(point)
      point = nextPoints.get(point)
    }
    loops.push(loop)
  }
  return loops
}

export function startLoopAt(loop: number[], point: number) {
  const start = loop.indexOf(point)
  return [...loop.slice(start), ...loop.slice(0, start)]
}

export function readPoint(values: Float32Array, index: number): Point {
  return [values[index * 3], values[index * 3 + 1], values[index * 3 + 2]]
}

export function createLoopReader(loop: number[], valueSets: { positions: Float32Array; normals: Float32Array }) {
  const points = [...loop, loop[0]].map(particle => readPoint(valueSets.positions, particle))
  const normals = [...loop, loop[0]].map(particle => readPoint(valueSets.normals, particle))
  const lengths = [0]
  for (let index = 1; index < points.length; index++) {
    const [x, y, z] = points[index]
    const [beforeX, beforeY, beforeZ] = points[index - 1]
    lengths.push(lengths[index - 1] + Math.hypot(x - beforeX, y - beforeY, z - beforeZ))
  }
  const total = lengths[lengths.length - 1]
  const at = (distance: number) => {
    const wanted = ((distance % total) + total) % total
    let low = 0
    let high = lengths.length - 1
    while (high - low > 1) {
      const middle = (low + high) >> 1
      if (lengths[middle] <= wanted) low = middle
      else high = middle
    }
    const share = (wanted - lengths[low]) / (lengths[high] - lengths[low] || 1)
    const blend = (first: Point, second: Point): Point => [
      mix(first[0], second[0], share),
      mix(first[1], second[1], share),
      mix(first[2], second[2], share),
    ]
    return { point: blend(points[low], points[high]), normal: blend(normals[low], normals[high]) }
  }
  return { total, at, distanceTo: (index: number) => lengths[index] }
}
