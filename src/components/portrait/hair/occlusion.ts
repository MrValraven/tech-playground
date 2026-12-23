import { clamp } from '../sculpt/fieldMath'
import type { HairGrid, RestField } from './restField'
import { LOOK_SIZE } from './strandSet'
import type { StrandSet } from './strandSet'

const MARCH_STEPS = 8
const THICKNESS_TO_DARKNESS = 0.075

type March = readonly [x: number, y: number, z: number, step: number]

function listMarches(columns: number, layer: number) {
  const marches: March[] = []
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      for (const z of [-1, 0, 1]) {
        if (x === 0 && y === 0 && z === 0) continue
        const length = Math.hypot(x, y, z)
        marches.push([x / length, y / length, z / length, z * layer + y * columns + x])
      }
    }
  }
  return marches
}

function gatherDensity(sets: readonly StrandSet[], { low, cell, columns, rows, depths }: HairGrid) {
  const layer = columns * rows
  const density = new Float32Array(layer * depths)
  const cellVolume = cell ** 3
  for (const { strandCount, pointsPerStrand, places, looks } of sets) {
    for (let strand = 0; strand < strandCount; strand++) {
      const width = Math.min(Math.abs(looks[strand * LOOK_SIZE + 1]), 0.014)
      for (let index = 1; index < pointsPerStrand; index++) {
        const offset = (strand * pointsPerStrand + index) * 4
        const spanX = places[offset] - places[offset - 4]
        const spanY = places[offset + 1] - places[offset - 3]
        const spanZ = places[offset + 2] - places[offset - 2]
        const amount = (Math.sqrt(spanX * spanX + spanY * spanY + spanZ * spanZ) * width) / cellVolume / 3
        for (let part = 0; part < 3; part++) {
          const share = (part + 0.5) / 3
          const column = Math.floor((places[offset] - spanX * share - low[0]) / cell)
          const row = Math.floor((places[offset + 1] - spanY * share - low[1]) / cell)
          const depth = Math.floor((places[offset + 2] - spanZ * share - low[2]) / cell)
          if (column < 0 || row < 0 || depth < 0 || column >= columns || row >= rows || depth >= depths) continue
          density[depth * layer + row * columns + column] += amount
        }
      }
    }
  }
  return density
}

function gatherOpenness(density: Float32Array, field: RestField, { low, cell, columns, rows, depths }: HairGrid) {
  const layer = columns * rows
  const marches = listMarches(columns, layer)
  const darkness = new Float32Array(density.length)
  const isNeeded = new Uint8Array(density.length)
  for (let depth = 1; depth < depths - 1; depth++) {
    for (let row = 1; row < rows - 1; row++) {
      for (let column = 1; column < columns - 1; column++) {
        const index = depth * layer + row * columns + column
        if (density[index] > 0) {
          for (const step of [0, 1, columns, layer, 1 + columns, 1 + layer, columns + layer, 1 + columns + layer]) {
            isNeeded[index + step] = 1
            isNeeded[index - step] = 1
          }
        }
      }
    }
  }
  for (let depth = 0; depth < depths; depth++) {
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const index = depth * layer + row * columns + column
        const distance = field.distanceAt(
          low[0] + (column + 0.5) * cell,
          low[1] + (row + 0.5) * cell,
          low[2] + (depth + 0.5) * cell,
        )
        const solidity = clamp(0.5 - distance / cell, 0, 1)
        darkness[index] = density[index] * cell * THICKNESS_TO_DARKNESS + solidity * 1.4
      }
    }
  }
  const openness = new Float32Array(density.length * 4)
  for (let depth = 0; depth < depths; depth++) {
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const index = depth * layer + row * columns + column
        if (isNeeded[index] === 0) continue
        let average = 0
        let bentX = 0
        let bentY = 0
        let bentZ = 0
        for (const [x, y, z, step] of marches) {
          const length = cell * Math.hypot(Math.sign(x), Math.sign(y), Math.sign(z))
          let gathered = darkness[index] * 0.5
          let place = index
          const steps = Math.min(
            MARCH_STEPS,
            x > 0 ? columns - 1 - column : x < 0 ? column : MARCH_STEPS,
            y > 0 ? rows - 1 - row : y < 0 ? row : MARCH_STEPS,
            z > 0 ? depths - 1 - depth : z < 0 ? depth : MARCH_STEPS,
          )
          for (let march = 0; march < steps; march++) {
            place += step
            gathered += darkness[place]
          }
          const light = Math.exp((-gathered * length) / cell)
          average += light
          bentX += light * x
          bentY += light * y
          bentZ += light * z
        }
        const share = 1 / marches.length
        openness[index * 4] = bentX * share * 3
        openness[index * 4 + 1] = bentY * share * 3
        openness[index * 4 + 2] = bentZ * share * 3
        openness[index * 4 + 3] = average * share
      }
    }
  }
  return openness
}

export function bakeOcclusion(sets: readonly StrandSet[], field: RestField, grid: HairGrid) {
  const { low, cell, columns, rows, depths } = grid
  const layer = columns * rows
  const openness = gatherOpenness(gatherDensity(sets, grid), field, grid)
  const mixed = new Float32Array(4)
  for (const { strandCount, pointsPerStrand, places, shades, exposures } of sets) {
    for (let texel = 0; texel < strandCount * pointsPerStrand; texel++) {
      const offset = texel * 4
      const exposure = exposures[Math.floor(texel / pointsPerStrand)]
      const across = clamp((places[offset] - low[0]) / cell - 0.5, 0, columns - 1.001)
      const upward = clamp((places[offset + 1] - low[1]) / cell - 0.5, 0, rows - 1.001)
      const inward = clamp((places[offset + 2] - low[2]) / cell - 0.5, 0, depths - 1.001)
      const column = Math.floor(across)
      const row = Math.floor(upward)
      const depth = Math.floor(inward)
      const shareX = across - column
      const shareY = upward - row
      const shareZ = inward - depth
      const base = (depth * layer + row * columns + column) * 4
      mixed.fill(0)
      for (let corner = 0; corner < 8; corner++) {
        const stepX = corner & 1
        const stepY = (corner >> 1) & 1
        const stepZ = corner >> 2
        const weight = (stepX ? shareX : 1 - shareX) * (stepY ? shareY : 1 - shareY) * (stepZ ? shareZ : 1 - shareZ)
        const from = base + (stepX + stepY * columns + stepZ * layer) * 4
        for (let channel = 0; channel < 4; channel++) mixed[channel] += openness[from + channel] * weight
      }
      for (let channel = 0; channel < 3; channel++) {
        shades[offset + channel] = Math.round(clamp(mixed[channel] * exposure * 0.5 + 0.5, 0, 1) * 255)
      }
      shades[offset + 3] = Math.round(clamp(mixed[3] * exposure, 0, 1) * 255)
    }
  }
}
