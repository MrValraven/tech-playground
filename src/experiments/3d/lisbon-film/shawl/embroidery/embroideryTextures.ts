import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, MirroredRepeatWrapping, RGFormat, SRGBColorSpace, UnsignedByteType } from 'three'
import { CLOTH_SIZE } from '../cloth/weave'
import { createNeedle } from './needle'
import { sewShawl } from './pattern'

const SIZE = 2048
export const WOOL_RED = '#8c0a16'

function createContext(isReadBack: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const context = canvas.getContext('2d', { willReadFrequently: isReadBack })
  if (!context) throw new Error('The red shawl is embroidered on a 2D canvas, and this browser refused to create one.')
  return context
}

export function createEmbroideryTextures() {
  const color = createContext(false)
  const relief = createContext(true)
  color.fillStyle = WOOL_RED
  color.fillRect(0, 0, SIZE, SIZE)
  relief.fillStyle = '#000000'
  relief.fillRect(0, 0, SIZE, SIZE)
  const pixelsPerMetre = SIZE / (CLOTH_SIZE / 2)
  color.scale(pixelsPerMetre, pixelsPerMetre)
  relief.scale(pixelsPerMetre, pixelsPerMetre)
  sewShawl(createNeedle(color, relief))

  const colorTexture = new CanvasTexture(color.canvas)
  colorTexture.colorSpace = SRGBColorSpace
  const { data } = relief.getImageData(0, 0, SIZE, SIZE)
  const heights = new Uint8Array(SIZE * SIZE * 2)
  for (let pixel = 0; pixel < SIZE * SIZE; pixel++) {
    heights[pixel * 2] = data[pixel * 4]
    heights[pixel * 2 + 1] = data[pixel * 4 + 1]
  }
  const reliefTexture = new DataTexture(heights, SIZE, SIZE, RGFormat, UnsignedByteType)
  for (const texture of [colorTexture, reliefTexture]) {
    texture.flipY = false
    texture.wrapS = texture.wrapT = MirroredRepeatWrapping
    texture.magFilter = LinearFilter
    texture.minFilter = LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.anisotropy = 16
    texture.needsUpdate = true
  }
  return { color: colorTexture, relief: reliefTexture }
}

export type EmbroideryTextures = ReturnType<typeof createEmbroideryTextures>
