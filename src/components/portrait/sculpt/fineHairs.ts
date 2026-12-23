import type { Point } from './fieldMath'

export interface HairMesh {
  points: Float32Array<ArrayBuffer>
  normals: Float32Array<ArrayBuffer>
  roots: Float32Array<ArrayBuffer>
  girths: Float32Array<ArrayBuffer>
  tones: Float32Array<ArrayBuffer>
  indices: Uint32Array<ArrayBuffer>
}

export interface FineHair {
  path: readonly Point[]
  thickness: number
  tone: number
  isLidLine?: boolean
}

const SIDES = 4

export interface HairMeshOptions {
  sides?: number
  hasPointedTips?: boolean
}

export function buildHairMesh(hairs: readonly FineHair[], { sides = SIDES, hasPointedTips = false }: HairMeshOptions = {}): HairMesh {
  const points: number[] = []
  const normals: number[] = []
  const roots: number[] = []
  const girths: number[] = []
  const tones: number[] = []
  const indices: number[] = []

  function addVertex(centre: Point, normal: readonly number[], radius: number, root: Point, tone: number) {
    points.push(centre[0] + normal[0] * radius, centre[1] + normal[1] * radius, centre[2] + normal[2] * radius)
    normals.push(normal[0], normal[1], normal[2])
    roots.push(root[0], root[1], root[2])
    girths.push(radius)
    tones.push(tone)
  }

  for (const { path, thickness, tone, isLidLine } of hairs) {
    const start = points.length / 3
    path.forEach((point, index) => {
      const before = path[Math.max(index - 1, 0)]
      const after = path[Math.min(index + 1, path.length - 1)]
      const alongX = after[0] - before[0]
      const alongY = after[1] - before[1]
      const alongZ = after[2] - before[2]
      const length = Math.hypot(alongX, alongY, alongZ) || 1
      const forward = [alongX / length, alongY / length, alongZ / length]
      const reference = Math.abs(forward[2]) < 0.8 ? [0, 0, 1] : [0, 1, 0]
      const across = [
        forward[1] * reference[2] - forward[2] * reference[1],
        forward[2] * reference[0] - forward[0] * reference[2],
        forward[0] * reference[1] - forward[1] * reference[0],
      ]
      const acrossLength = Math.hypot(...across) || 1
      across.forEach((value, axis) => {
        across[axis] = value / acrossLength
      })
      const upward = [
        across[1] * forward[2] - across[2] * forward[1],
        across[2] * forward[0] - across[0] * forward[2],
        across[0] * forward[1] - across[1] * forward[0],
      ]
      const share = index / (path.length - 1)
      const taper = isLidLine
        ? Math.min(share * 5, (1 - share) * 8, 1)
        : Math.pow(1 - share, 0.7) * (0.45 + 0.55 * Math.min(share * 4, 1))
      const radius = thickness * taper + 0.0002
      const root = isLidLine ? point : path[0]
      if (hasPointedTips && index === path.length - 1) {
        addVertex(point, forward, radius, root, tone)
        return
      }
      for (let side = 0; side < sides; side++) {
        const turn = (side / sides) * Math.PI * 2
        const normal = [0, 1, 2].map(axis => across[axis] * Math.cos(turn) + upward[axis] * Math.sin(turn))
        addVertex(point, normal, radius, root, tone)
        if (index === path.length - 1) continue
        const next = (side + 1) % sides
        const corner = start + index * sides
        if (hasPointedTips && index === path.length - 2) {
          indices.push(corner + side, corner + next, corner + sides)
          continue
        }
        indices.push(corner + side, corner + next, corner + sides + side)
        indices.push(corner + next, corner + sides + next, corner + sides + side)
      }
    })
  }
  return {
    points: new Float32Array(points),
    normals: new Float32Array(normals),
    roots: new Float32Array(roots),
    girths: new Float32Array(girths),
    tones: new Float32Array(tones),
    indices: new Uint32Array(indices),
  }
}
