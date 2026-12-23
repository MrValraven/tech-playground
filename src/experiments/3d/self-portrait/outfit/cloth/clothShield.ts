import { bakeSymmetricField } from '../../../../../components/portrait/cloth/bodyCollision'
import type { CollisionBody, FieldBounds } from '../../../../../components/portrait/cloth/bodyCollision'
import type { ClothMesh } from '../../../../../components/portrait/cloth/clothMesh'
import { computeNormals } from '../../../../../components/portrait/cloth/shell'
import { mix, smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'

const BOUNDS: FieldBounds = { low: [0, -3.4, -1.5], high: [1.9, -0.8, 1.1], cell: 0.05 }
const REACH = 0.15
const FLAT_REACH = 0.045

function bakeHalf(mesh: ClothMesh, normals: Float32Array, body: CollisionBody, mirror: number) {
  const { low, high, cell } = BOUNDS
  const counts = low.map((value, axis) => Math.ceil((high[axis] - value) / cell) + 1)
  const distances = new Float32Array(counts[0] * counts[1] * counts[2]).fill(Infinity)
  const nearest = new Float32Array(distances.length).fill(Infinity)
  const { positions } = mesh
  for (let offset = 0; offset < positions.length; offset += 3) {
    const x = positions[offset] * mirror
    const y = positions[offset + 1]
    const z = positions[offset + 2]
    if (x < -REACH || x > high[0] || y < low[1] || y > high[1]) continue
    const normalX = normals[offset] * mirror
    const starts = [x, y, z].map((value, axis) => Math.max(Math.ceil((value - REACH - low[axis]) / cell), 0))
    const ends = [x, y, z].map((value, axis) => Math.min(Math.floor((value + REACH - low[axis]) / cell), counts[axis] - 1))
    for (let slice = starts[2]; slice <= ends[2]; slice++) {
      for (let row = starts[1]; row <= ends[1]; row++) {
        for (let column = starts[0]; column <= ends[0]; column++) {
          const gapX = low[0] + column * cell - x
          const gapY = low[1] + row * cell - y
          const gapZ = low[2] + slice * cell - z
          const square = gapX * gapX + gapY * gapY + gapZ * gapZ
          const index = (slice * counts[1] + row) * counts[0] + column
          if (square > REACH * REACH || square >= nearest[index]) continue
          nearest[index] = square
          const above = gapX * normalX + gapY * normals[offset + 1] + gapZ * normals[offset + 2]
          const beside = Math.max(Math.sqrt(Math.max(square - above * above, 0)) - FLAT_REACH, 0)
          distances[index] = beside === 0 ? above : Math.hypot(above, beside)
        }
      }
    }
  }
  const normal = new Float32Array(3)
  return bakeSymmetricField((x, y, z, index) => Math.min(distances[index], body.sample(x, y, z, normal)), BOUNDS)
}

export function shieldWithCloth(mesh: ClothMesh, body: CollisionBody): CollisionBody {
  const normals = computeNormals(mesh.positions, mesh.quads)
  const left = bakeHalf(mesh, normals, body, 1)
  const right = bakeHalf(mesh, normals, body, -1)
  return {
    values: left.values,
    sample: (x, y, z, normal) => (x < 0 ? right : left).sample(x, y, z, normal),
  }
}

export function clothShieldClearance(reach: number, stand: number) {
  const overStand = smoothstep(0.06, 0.16, stand)
  return mix(0.036, 0.125, overStand * smoothstep(stand + 0.16, stand + 0.02, reach))
}
