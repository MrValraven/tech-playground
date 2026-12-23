import { BufferAttribute, BufferGeometry, Color, Mesh } from 'three'
import type { Physique } from '../../../../alfama-tram/people/physique'
import { FABRIC } from '../tailoring/fabrics'
import type { TorsoShape } from '../tailoring/torsoShape'
import { smooth } from '../turning'
import { createClothMaterial } from './clothMaterial'
import { SkirtMotion } from './skirtMotion'
import { planSkirt, SKIRT_COLUMNS, SKIRT_HEM, SKIRT_ROWS, SKIRT_TOP } from './skirtPlan'

const GORES = 8
const COLUMNS_PER_GORE = 11
const ROUND = GORES * COLUMNS_PER_GORE
const STRIDE = GORES * (COLUMNS_PER_GORE + 1)
const ROWS = 30
const HEM_ROWS = 3
const FLUTES = 13
const HEM_DEPTH = 0.03
const OUTLINE_STRIDE = 2

const blend = (share: number) => {
  const square = share * share
  const cube = square * share
  return [-0.5 * cube + square - 0.5 * share, 1.5 * cube - 2.5 * square + 1, -1.5 * cube + 2 * square + 0.5 * share, 0.5 * cube - 0.5 * square]
}

export function createSkirt(physique: Physique, bodice: TorsoShape, color: string) {
  const motion = new SkirtMotion(physique, bodice)
  const vertexCount = STRIDE * (ROWS + HEM_ROWS)
  const positions = new Float32Array(vertexCount * 3)
  const normals = new Float32Array(vertexCount * 3)
  const smoothRows = new Float32Array(SKIRT_COLUMNS * ROWS * 3)
  const grid = new Float32Array(ROUND * ROWS * 3)
  const facings = new Float32Array(ROUND * ROWS * 3)
  const flutes = new Float32Array(ROUND * ROWS)
  const rowBlends = Array.from({ length: ROWS }, (_, row) => {
    const at = (row / (ROWS - 1)) * (SKIRT_ROWS - 1)
    const start = Math.min(SKIRT_ROWS - 2, Math.floor(at))
    return { places: [-1, 0, 1, 2].map(step => Math.min(SKIRT_ROWS - 1, Math.max(0, start + step))), shares: blend(at - start) }
  })
  const columnBlends = Array.from({ length: ROUND }, (_, column) => {
    const at = (column / ROUND) * SKIRT_COLUMNS
    const start = Math.floor(at)
    return { places: [-1, 0, 1, 2].map(step => (start + step + SKIRT_COLUMNS) % SKIRT_COLUMNS), shares: blend(at - start) }
  })
  const { geometry, visible } = weaveSkirt(physique, bodice, color, positions, normals)
  const material = createClothMaterial(null)
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.onBeforeShadow = () => geometry.setDrawRange(visible, Infinity)
  mesh.onAfterShadow = () => geometry.setDrawRange(0, visible)
  geometry.setDrawRange(0, visible)

  for (let row = 0; row < ROWS; row++) {
    const lowness = row / (ROWS - 1)
    for (let column = 0; column < ROUND; column++) {
      const angle = (column / ROUND) * Math.PI * 2
      const wave = Math.cos(angle * FLUTES + Math.sin(angle * 3 + 0.6) * 0.9 + lowness * 0.5)
      flutes[row * ROUND + column] = (wave * 0.0105 * (0.7 + 0.3 * Math.sin(angle * 5 + 2)) + 0.003) * smooth(lowness, 0.03, 0.85) * physique.scale
    }
  }

  const smoothGrid = () => {
    const { spots } = motion
    rowBlends.forEach(({ places, shares }, row) => {
      for (let column = 0; column < SKIRT_COLUMNS; column++) {
        for (let axis = 0; axis < 3; axis++) {
          let total = 0
          for (let term = 0; term < 4; term++) total += spots[(places[term] * SKIRT_COLUMNS + column) * 3 + axis] * shares[term]
          smoothRows[(row * SKIRT_COLUMNS + column) * 3 + axis] = total
        }
      }
    })
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < ROUND; column++) {
        const { places, shares } = columnBlends[column]
        for (let axis = 0; axis < 3; axis++) {
          let total = 0
          for (let term = 0; term < 4; term++) total += smoothRows[(row * SKIRT_COLUMNS + places[term]) * 3 + axis] * shares[term]
          grid[(row * ROUND + column) * 3 + axis] = total
        }
      }
    }
  }

  const findFacings = () => {
    for (let row = 0; row < ROWS; row++) {
      const above = Math.max(0, row - 1) * ROUND
      const below = Math.min(ROWS - 1, row + 1) * ROUND
      for (let column = 0; column < ROUND; column++) {
        const left = (row * ROUND + ((column + ROUND - 1) % ROUND)) * 3
        const right = (row * ROUND + ((column + 1) % ROUND)) * 3
        const upper = (above + column) * 3
        const lower = (below + column) * 3
        const aroundX = grid[right] - grid[left]
        const aroundY = grid[right + 1] - grid[left + 1]
        const aroundZ = grid[right + 2] - grid[left + 2]
        const upwardX = grid[upper] - grid[lower]
        const upwardY = grid[upper + 1] - grid[lower + 1]
        const upwardZ = grid[upper + 2] - grid[lower + 2]
        const facingX = aroundY * upwardZ - aroundZ * upwardY
        const facingY = aroundZ * upwardX - aroundX * upwardZ
        const facingZ = aroundX * upwardY - aroundY * upwardX
        const length = Math.hypot(facingX, facingY, facingZ) || 1
        const slot = (row * ROUND + column) * 3
        facings[slot] = facingX / length
        facings[slot + 1] = facingY / length
        facings[slot + 2] = facingZ / length
      }
    }
  }

  const layFlutes = () => {
    for (let index = 0; index < flutes.length; index++) {
      for (let axis = 0; axis < 3; axis++) grid[index * 3 + axis] += facings[index * 3 + axis] * flutes[index]
    }
  }

  const fillVertices = () => {
    for (let row = 0; row < ROWS + HEM_ROWS; row++) {
      const turnedUp = Math.max(0, row - ROWS + 1)
      const source = turnedUp > 0 ? ROWS - turnedUp : row
      const inset = turnedUp > 0 ? 0.0035 : 0
      for (let column = 0; column < STRIDE; column++) {
        const gore = Math.floor(column / (COLUMNS_PER_GORE + 1))
        const around = (column - gore) % ROUND
        const from = (source * ROUND + around) * 3
        const to = (row * STRIDE + column) * 3
        for (let axis = 0; axis < 3; axis++) {
          positions[to + axis] = grid[from + axis] - facings[from + axis] * inset
          normals[to + axis] = facings[from + axis] * (turnedUp > 1 ? -1 : 1)
        }
      }
    }
  }

  return {
    mesh,
    motion,
    show() {
      smoothGrid()
      findFacings()
      layFlutes()
      findFacings()
      fillVertices()
      geometry.attributes.position.needsUpdate = true
      geometry.attributes.normal.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}

export type Skirt = ReturnType<typeof createSkirt>

function weaveSkirt(physique: Physique, bodice: TorsoShape, color: string, positions: Float32Array, normals: Float32Array) {
  const rest = planSkirt(physique, bodice)
  const paint = new Color(color)
  const colors: number[] = []
  const weaves: number[] = []
  const traits: number[] = []
  const indices: number[] = []
  const length = (SKIRT_TOP - SKIRT_HEM) * physique.scale
  for (let row = 0; row < ROWS + HEM_ROWS; row++) {
    const lowness = Math.min(1, row / (ROWS - 1))
    const isInside = row >= ROWS + 1
    const restRow = Math.round(lowness * (SKIRT_ROWS - 1))
    const girth = Array.from({ length: SKIRT_COLUMNS }, (_, column) => rest[restRow * SKIRT_COLUMNS + column].distanceTo(rest[restRow * SKIRT_COLUMNS + ((column + 1) % SKIRT_COLUMNS)])).reduce((sum, span) => sum + span, 0)
    for (let column = 0; column < STRIDE; column++) {
      const gore = Math.floor(column / (COLUMNS_PER_GORE + 1))
      const inGore = (column % (COLUMNS_PER_GORE + 1)) / COLUMNS_PER_GORE - 0.5
      colors.push(paint.r, paint.g, paint.b)
      weaves.push(gore * 0.431 + (inGore * girth) / GORES, (1 - lowness) * length + gore * 0.077, 0.18, 0.4 * smooth(lowness, 0.05, 0.6))
      const hemStitch = Math.abs(lowness * length - (length - HEM_DEPTH)) < 0.006 ? 0.93 : 1
      traits.push(FABRIC.blossom, isInside ? 0.4 : hemStitch)
    }
  }
  for (let row = 0; row < ROWS + HEM_ROWS - 1; row++) {
    for (let column = 0; column < STRIDE; column++) {
      if (column % (COLUMNS_PER_GORE + 1) === COLUMNS_PER_GORE) continue
      const upper = row * STRIDE + column
      const lower = upper + STRIDE
      indices.push(lower, lower + 1, upper + 1, lower, upper + 1, upper)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geometry.setAttribute('weave', new BufferAttribute(new Float32Array(weaves), 4))
  geometry.setAttribute('traits', new BufferAttribute(new Float32Array(traits), 2))
  const visible = indices.length
  for (let row = 0; row < ROWS - 1; row += OUTLINE_STRIDE) {
    const lowerRow = Math.min(ROWS - 1, row + OUTLINE_STRIDE)
    for (let column = 0; column < STRIDE; column += OUTLINE_STRIDE) {
      const next = (column + OUTLINE_STRIDE) % STRIDE
      const [upper, upperNext, lower, lowerNext] = [row * STRIDE + column, row * STRIDE + next, lowerRow * STRIDE + column, lowerRow * STRIDE + next]
      indices.push(lower, lowerNext, upperNext, lower, upperNext, upper)
    }
  }
  geometry.setIndex(indices)
  return { geometry, visible }
}
