import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three'
import { createRandom } from './random'

const SIZE = 256

function tileableLayer(seed: number, startCells: number, octaves: number) {
  const random = createRandom(seed)
  const layer = new Float32Array(SIZE * SIZE)
  let amplitude = 1
  let total = 0
  for (let octave = 0; octave < octaves; octave++) {
    const cells = startCells * 2 ** octave
    const lattice = Float32Array.from({ length: cells * cells }, () => random.next())
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const gridX = (x / SIZE) * cells
        const gridY = (y / SIZE) * cells
        const column = Math.floor(gridX)
        const row = Math.floor(gridY)
        const shareX = gridX - column
        const shareY = gridY - row
        const easeX = shareX * shareX * (3 - 2 * shareX)
        const easeY = shareY * shareY * (3 - 2 * shareY)
        const at = (offsetX: number, offsetY: number) =>
          lattice[((row + offsetY) % cells) * cells + ((column + offsetX) % cells)]
        const upper = at(0, 0) + (at(1, 0) - at(0, 0)) * easeX
        const lower = at(0, 1) + (at(1, 1) - at(0, 1)) * easeX
        layer[y * SIZE + x] += (upper + (lower - upper) * easeY) * amplitude
      }
    }
    total += amplitude
    amplitude *= 0.5
  }
  return layer.map((value) => value / total)
}

export function createNoiseTexture() {
  const layers = [tileableLayer(3, 8, 4), tileableLayer(11, 16, 3), tileableLayer(23, 64, 2), tileableLayer(31, 4, 5)]
  const pixels = new Uint8Array(SIZE * SIZE * 4)
  layers.forEach((layer, channel) => {
    layer.forEach((value, index) => {
      pixels[index * 4 + channel] = Math.round(Math.min(1, Math.max(0, (value - 0.5) * 1.5 + 0.5)) * 255)
    })
  })
  const texture = new DataTexture(pixels, SIZE, SIZE, RGBAFormat)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}
