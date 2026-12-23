import { clamp } from '../sculpt/fieldMath'
import type { DistanceField } from '../sculpt/fieldMath'

const LOW = [-3, -9, -2] as const
const CELL = 0.11
const COUNTS = [56, 74, 38] as const
const DIRECTION_COUNT = 30
const PROBE_DISTANCES = [0.13, 0.26, 0.42, 0.64, 0.95] as const
const PROBE_SPANS = [0.13, 0.14, 0.18, 0.26, 0.36] as const
const CLOTH_DENSITY = 5.5

export interface OcclusionVolume {
  addSurface: (positions: Float32Array, spacing: number) => void
  opennessAt: (x: number, y: number, z: number, normalX: number, normalY: number, normalZ: number) => number
}

function spreadDirections() {
  const directions = new Float32Array(DIRECTION_COUNT * 3)
  for (let index = 0; index < DIRECTION_COUNT; index++) {
    const height = 1 - (2 * (index + 0.5)) / DIRECTION_COUNT
    const turn = index * 2.399963
    const reach = Math.sqrt(1 - height * height)
    directions[index * 3] = Math.cos(turn) * reach
    directions[index * 3 + 1] = height
    directions[index * 3 + 2] = Math.sin(turn) * reach
  }
  return directions
}

export function createOcclusionVolume(solid: DistanceField): OcclusionVolume {
  const [countX, countY, countZ] = COUNTS
  const rowStride = countX
  const sliceStride = countX * countY
  const density = new Float32Array(countX * countY * countZ)
  const directions = spreadDirections()
  for (let slice = 0, index = 0; slice < countZ; slice++) {
    for (let row = 0; row < countY; row++) {
      for (let column = 0; column < countX; column++, index++) {
        const distance = solid(LOW[0] + column * CELL, LOW[1] + row * CELL, LOW[2] + slice * CELL)
        density[index] = clamp(0.5 - distance / CELL, 0, 1) * 12
      }
    }
  }

  const addSurface = (positions: Float32Array, spacing: number) => {
    const share = ((spacing * spacing) / (CELL * CELL * CELL)) * CLOTH_DENSITY * 0.12
    for (let offset = 0; offset < positions.length; offset += 3) {
      const gridX = clamp((positions[offset] - LOW[0]) / CELL, 0, countX - 1.01)
      const gridY = clamp((positions[offset + 1] - LOW[1]) / CELL, 0, countY - 1.01)
      const gridZ = clamp((positions[offset + 2] - LOW[2]) / CELL, 0, countZ - 1.01)
      const column = Math.floor(gridX)
      const row = Math.floor(gridY)
      const slice = Math.floor(gridZ)
      for (let corner = 0; corner < 8; corner++) {
        const stepX = corner & 1
        const stepY = (corner >> 1) & 1
        const stepZ = corner >> 2
        const weight =
          Math.abs(1 - stepX - gridX + column) * Math.abs(1 - stepY - gridY + row) * Math.abs(1 - stepZ - gridZ + slice)
        density[(slice + stepZ) * sliceStride + (row + stepY) * rowStride + column + stepX] += share * weight
      }
    }
  }

  const densityAt = (x: number, y: number, z: number) => {
    const gridX = clamp((x - LOW[0]) / CELL, 0, countX - 1.01)
    const gridY = clamp((y - LOW[1]) / CELL, 0, countY - 1.01)
    const gridZ = clamp((z - LOW[2]) / CELL, 0, countZ - 1.01)
    const column = Math.floor(gridX)
    const row = Math.floor(gridY)
    const slice = Math.floor(gridZ)
    const shareX = gridX - column
    const shareY = gridY - row
    const shareZ = gridZ - slice
    const base = slice * sliceStride + row * rowStride + column
    const readRow = (start: number) => density[start] + (density[start + 1] - density[start]) * shareX
    const near = readRow(base) + (readRow(base + rowStride) - readRow(base)) * shareY
    const far = readRow(base + sliceStride) + (readRow(base + sliceStride + rowStride) - readRow(base + sliceStride)) * shareY
    return near + (far - near) * shareZ
  }

  const opennessAt = (x: number, y: number, z: number, normalX: number, normalY: number, normalZ: number) => {
    let openness = 0
    let total = 0
    for (let index = 0; index < directions.length; index += 3) {
      const directionX = directions[index]
      const directionY = directions[index + 1]
      const directionZ = directions[index + 2]
      const facing = directionX * normalX + directionY * normalY + directionZ * normalZ
      if (facing < 0.12) continue
      let blocked = 0
      for (let probe = 0; probe < PROBE_DISTANCES.length; probe++) {
        const reach = PROBE_DISTANCES[probe]
        blocked += densityAt(x + directionX * reach, y + directionY * reach, z + directionZ * reach) * PROBE_SPANS[probe]
        if (blocked > 4) break
      }
      openness += facing * Math.exp(-blocked)
      total += facing
    }
    return openness / total
  }

  return { addSurface, opennessAt }
}
