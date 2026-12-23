import type { CollisionBody } from './bodyCollision'
import type { ClothMesh } from './clothMesh'

const SMOOTHING_ROUNDS = 10
const SAFETY_GAP = 0.03

export function measureLooseness(mesh: ClothMesh, under: CollisionBody, freedomAt: (height: number) => number) {
  const { positions, quads } = mesh
  const pointCount = positions.length / 3
  const normal = new Float32Array(3)
  const limits = new Float32Array(pointCount)
  for (let point = 0; point < pointCount; point++) {
    const x = positions[point * 3]
    const y = positions[point * 3 + 1]
    const z = positions[point * 3 + 2]
    const freedom = freedomAt(y)
    const gap = Math.max(under.sample(x, y, z, normal) - SAFETY_GAP, 0)
    const inward = Math.max(-normal[0], -normal[0] * 0.1) + Math.max(normal[2] * 0.6, -normal[2] * 0.1) + 0.08
    limits[point] = inward > 0 ? Math.min(freedom, gap / inward) : freedom
  }
  let current = limits.slice()
  for (let round = 0; round < SMOOTHING_ROUNDS; round++) {
    const sums = new Float32Array(pointCount)
    const counts = new Uint8Array(pointCount)
    for (let corner = 0; corner < quads.length; corner++) {
      const next = quads[(corner & ~3) + ((corner + 1) & 3)]
      sums[quads[corner]] += current[next]
      counts[quads[corner]]++
      sums[next] += current[quads[corner]]
      counts[next]++
    }
    current = current.map((_, point) => Math.min(sums[point] / counts[point], limits[point]))
  }
  return current
}
