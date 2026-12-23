import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three'
import { SIDE } from '../cloth/weave'
import type { FringeChains } from './fringeChains'
import { hemRoots, LINKS } from './fringeLayout'

export const CHAINS_PER_SIDE = SIDE + 2
const COLUMNS = CHAINS_PER_SIDE * 4
const ROWS = LINKS + 1
const HIDDEN = ((SIDE * SIDE - 1) / 2) * 3

export class FringeTexture {
  readonly texture: DataTexture
  private readonly values = new Float32Array(COLUMNS * ROWS * 4)

  constructor() {
    this.texture = new DataTexture(this.values, COLUMNS, ROWS, RGBAFormat, FloatType)
    this.texture.minFilter = NearestFilter
    this.texture.magFilter = NearestFilter
    this.texture.generateMipmaps = false
    this.texture.needsUpdate = true
  }

  upload(grid: Float64Array, roots: Float64Array, chains: FringeChains, lead: number, shownSides = 4) {
    const { values } = this
    const { places, earlier } = chains
    const chainLead = chains.leadFor(lead)
    for (let side = 0; side < 4; side++) {
      for (let along = 0; along < SIDE; along++) {
        const chain = side * SIDE + along
        const isShown = side < shownSides
        const root = isShown ? hemRoots[chain] : HIDDEN
        const column = side * CHAINS_PER_SIDE + along + 1
        for (let axis = 0; axis < 3; axis++) {
          values[column * 4 + axis] = grid[root + axis]
          const shift = grid[root + axis] - roots[root + axis]
          for (let link = 0; link < LINKS; link++) {
            const index = (chain * LINKS + link) * 3 + axis
            values[((link + 1) * COLUMNS + column) * 4 + axis] = isShown ? places[index] + (places[index] - earlier[index]) * chainLead + shift : grid[root + axis]
          }
        }
      }
      for (let row = 0; row < ROWS; row++) {
        const first = (row * COLUMNS + side * CHAINS_PER_SIDE) * 4
        const last = first + (CHAINS_PER_SIDE - 1) * 4
        for (let axis = 0; axis < 3; axis++) {
          values[first + axis] = values[first + 4 + axis] * 2 - values[first + 8 + axis]
          values[last + axis] = values[last - 4 + axis] * 2 - values[last - 8 + axis]
        }
      }
    }
    this.texture.needsUpdate = true
  }

  dispose() {
    this.texture.dispose()
  }
}
