import { clamp, smoothstep } from './fieldMath'

export interface SkinFold {
  path: readonly (readonly [number, number])[]
  depth: number
  width: number
  overhang: number
}

function createFold({ path, depth, width, overhang }: SkinFold) {
  const sides = path.map(([side]) => side)
  const heights = path.map(([, height]) => height)
  const margin = width * 3
  const left = Math.min(...sides) - margin
  const right = Math.max(...sides) + margin
  const low = Math.min(...heights) - margin
  const high = Math.max(...heights) + margin
  const pieces = path.length - 1

  return (side: number, y: number) => {
    if (side < left || side > right || y < low || y > high) return 0
    let nearest = Infinity
    let share = 0
    let offset = 0
    for (let piece = 0; piece < pieces; piece++) {
      const [fromSide, fromHeight] = path[piece]
      const alongSide = path[piece + 1][0] - fromSide
      const alongHeight = path[piece + 1][1] - fromHeight
      const length = Math.hypot(alongSide, alongHeight)
      const travelled = clamp(((side - fromSide) * alongSide + (y - fromHeight) * alongHeight) / (length * length), 0, 1)
      const missSide = side - fromSide - alongSide * travelled
      const missHeight = y - fromHeight - alongHeight * travelled
      const distance = Math.hypot(missSide, missHeight)
      if (distance >= nearest) continue
      nearest = distance
      share = (piece + travelled) / pieces
      offset = (alongSide * missHeight - alongHeight * missSide) / length
    }
    const fading = smoothstep(0, 0.22, share) * smoothstep(1, 0.7, share)
    const furrow = Math.exp(-((nearest / width) ** 2))
    const swelling = Math.exp(-(((offset - width * 1.7) / (width * 1.3)) ** 2)) * Math.exp(-((Math.max(nearest - Math.abs(offset), 0) / width) ** 2))
    return depth * fading * (furrow - overhang * swelling)
  }
}

export function createSkinFolds(folds: readonly SkinFold[]) {
  const depths = folds.map(createFold)
  return (side: number, y: number) => {
    let depth = 0
    for (const depthAt of depths) depth += depthAt(side, y)
    return depth
  }
}
