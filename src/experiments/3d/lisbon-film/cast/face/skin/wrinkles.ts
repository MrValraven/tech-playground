import { ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from 'three'
import { clamp } from '../sculpt/forms'
import type { Stroke } from '../plans/facePlan'

const SIZE = 1024

export interface Wrinkle {
  path: Stroke
  width: number
  depth: number
  isMoving?: boolean
}

const toColumn = (side: number) => {
  const depth = Math.sqrt(Math.max(0.0004, 0.115 - side * side * 1.05))
  return (0.5 + Math.atan2(side, depth + 0.04) / 3.2) * SIZE
}
const toRow = (y: number) => ((y + 0.4) / 1.45) * SIZE
const TEXELS = SIZE / 1.45

function smoothStroke(path: Stroke) {
  const smoothed: [number, number][] = []
  for (let index = 0; index < path.length - 1; index++) {
    const before = path[Math.max(0, index - 1)]
    const from = path[index]
    const to = path[index + 1]
    const after = path[Math.min(path.length - 1, index + 2)]
    for (let step = 0; step < 6; step++) {
      const share = step / 6
      const square = share * share
      const cube = square * share
      const blend = (axis: 0 | 1) => 0.5 * (2 * from[axis] + (to[axis] - before[axis]) * share + (2 * before[axis] - 5 * from[axis] + 4 * to[axis] - after[axis]) * square + (3 * from[axis] - before[axis] - 3 * to[axis] + after[axis]) * cube)
      smoothed.push([blend(0), blend(1)])
    }
  }
  const last = path[path.length - 1]
  smoothed.push([last[0], last[1]])
  return smoothed
}

export function paintWrinkles(wrinkles: readonly Wrinkle[]) {
  const texels = new Uint8Array(SIZE * SIZE * 4).fill(128)
  const press = (offset: number, slope: number) => {
    texels[offset] = clamp(texels[offset] + slope * 127, 0, 255)
  }
  for (const { path, width, depth, isMoving } of wrinkles) {
    const channel = isMoving ? 2 : 0
    const reach = width * TEXELS
    for (const sign of path[0][0] === 0 && path[path.length - 1][0] === 0 ? [1] : [1, -1]) {
      const points = smoothStroke(path).map(([side, y]) => [toColumn(side * sign), toRow(y)])
      const visited = new Map<number, [number, number, number]>()
      points.slice(1).forEach(([toX, toY], index) => {
        const [fromX, fromY] = points[index]
        const alongX = toX - fromX
        const alongY = toY - fromY
        const square = alongX * alongX + alongY * alongY || 1
        const margin = reach * 2.6
        for (let row = Math.floor(Math.min(fromY, toY) - margin); row <= Math.max(fromY, toY) + margin; row++) {
          for (let column = Math.floor(Math.min(fromX, toX) - margin); column <= Math.max(fromX, toX) + margin; column++) {
            const share = clamp(((column - fromX) * alongX + (row - fromY) * alongY) / square)
            const gapX = column - fromX - alongX * share
            const gapY = row - fromY - alongY * share
            const distance = Math.hypot(gapX, gapY)
            if (distance > margin) continue
            const key = row * SIZE + column
            const known = visited.get(key)
            if (known && Math.hypot(known[0], known[1]) <= distance) continue
            visited.set(key, [gapX, gapY, (index + share) / (points.length - 1)])
          }
        }
      })
      visited.forEach(([gapX, gapY, along], key) => {
        const fade = Math.pow(Math.sin(clamp(along * 0.94 + 0.03) * Math.PI), 0.7)
        const distance = Math.hypot(gapX, gapY) / reach
        const steepness = (depth * TEXELS * fade * 1.1 * Math.exp(-distance * distance)) / (reach * reach)
        press(key * 4 + channel, gapX * steepness)
        press(key * 4 + channel + 1, gapY * steepness)
      })
    }
  }
  const texture = new DataTexture(texels, SIZE, SIZE, RGBAFormat, UnsignedByteType)
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}
