import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three'
import { createRandom } from '../../../alfama-tram/random'

const SIZE = 512
const LAYERS = 4

function createLattice(period: number, seed: number) {
  const random = createRandom(seed)
  return Float32Array.from({ length: period * period }, () => random())
}

const eased = (share: number) => share * share * share * (share * (share * 6 - 15) + 10)

function addOctave(target: Float32Array, period: number, seed: number, strength: number) {
  const lattice = createLattice(period, seed)
  for (let row = 0; row < SIZE; row++) {
    const down = (row / SIZE) * period
    const cellDown = Math.floor(down)
    const shareDown = eased(down - cellDown)
    const upperRow = cellDown * period
    const lowerRow = ((cellDown + 1) % period) * period
    for (let column = 0; column < SIZE; column++) {
      const across = (column / SIZE) * period
      const cellAcross = Math.floor(across)
      const nextAcross = (cellAcross + 1) % period
      const shareAcross = eased(across - cellAcross)
      const upper = lattice[upperRow + cellAcross] * (1 - shareAcross) + lattice[upperRow + nextAcross] * shareAcross
      const lower = lattice[lowerRow + cellAcross] * (1 - shareAcross) + lattice[lowerRow + nextAcross] * shareAcross
      target[row * SIZE + column] += (upper * (1 - shareDown) + lower * shareDown) * strength
    }
  }
}

function createLayer(firstPeriod: number, octaves: number, seed: number) {
  const values = new Float32Array(SIZE * SIZE)
  for (let octave = 0; octave < octaves; octave++) addOctave(values, firstPeriod << octave, seed + octave, 0.5 ** octave)
  let lowest = Infinity
  let highest = -Infinity
  for (const value of values) {
    lowest = Math.min(lowest, value)
    highest = Math.max(highest, value)
  }
  return values.map(value => (value - lowest) / (highest - lowest))
}

function wrapSmoothly(texture: DataTexture) {
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export function createCloudNoise() {
  const layers = [createLayer(4, 6, 11), createLayer(6, 5, 37), createLayer(9, 5, 59), createLayer(16, 4, 83)]
  const pixels = new Uint8Array(SIZE * SIZE * LAYERS)
  layers.forEach((layer, index) => {
    for (let pixel = 0; pixel < layer.length; pixel++) pixels[pixel * LAYERS + index] = Math.round(layer[pixel] * 255)
  })
  return wrapSmoothly(new DataTexture(pixels, SIZE, SIZE, RGBAFormat, UnsignedByteType))
}

export const WAVES_PER_TILE = 32
export const STEEPEST_WAVE = 2

export function createWaveSlopes() {
  const heights = new Float32Array(SIZE * SIZE)
  addOctave(heights, WAVES_PER_TILE, 137, 1)
  const pixels = new Uint8Array(SIZE * SIZE * LAYERS)
  const perWave = SIZE / WAVES_PER_TILE / 2
  const packed = (slope: number) => Math.round((Math.max(-1, Math.min(1, slope / STEEPEST_WAVE)) * 0.5 + 0.5) * 255)
  for (let row = 0; row < SIZE; row++) {
    const above = ((row + SIZE - 1) % SIZE) * SIZE
    const below = ((row + 1) % SIZE) * SIZE
    for (let column = 0; column < SIZE; column++) {
      const across = heights[row * SIZE + ((column + 1) % SIZE)] - heights[row * SIZE + ((column + SIZE - 1) % SIZE)]
      const down = heights[below + column] - heights[above + column]
      pixels.set([packed(across * perWave), packed(down * perWave), 0, 255], (row * SIZE + column) * LAYERS)
    }
  }
  return wrapSmoothly(new DataTexture(pixels, SIZE, SIZE, RGBAFormat, UnsignedByteType))
}
