import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, SRGBColorSpace, UnsignedByteType } from 'three'

const WEAVE_SIZE = 256
const WEAVE_THREADS = 8

function finishTexture(texture: DataTexture, anisotropy: number) {
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = anisotropy
  texture.needsUpdate = true
  return texture
}

function threadThickness(thread: number, seed: number) {
  const value = Math.sin(thread * 127.1 + seed * 311.7) * 43758.5453
  return 0.74 + 0.5 * (value - Math.floor(value))
}

function weaveHeight(column: number, row: number) {
  const across = (((column + WEAVE_SIZE) % WEAVE_SIZE) / WEAVE_SIZE) * WEAVE_THREADS
  const along = (((row + WEAVE_SIZE) % WEAVE_SIZE) / WEAVE_SIZE) * WEAVE_THREADS
  const warpThread = Math.floor(across)
  const weftThread = Math.floor(along)
  const isWarpOver = (warpThread + weftThread) % 2 === 0
  const profile = (share: number, thickness: number) => Math.sqrt(Math.max(1 - (((share - 0.5) * 2) / thickness) ** 2, 0))
  const warpWave = Math.sin((along - weftThread) * Math.PI)
  const weftWave = Math.sin((across - warpThread) * Math.PI)
  const warp = profile(across - warpThread, threadThickness(warpThread, 1)) * (isWarpOver ? 0.55 + 0.45 * warpWave : 0.4 - 0.35 * warpWave)
  const weft = profile(along - weftThread, threadThickness(weftThread, 2)) * (isWarpOver ? 0.4 - 0.35 * weftWave : 0.55 + 0.45 * weftWave)
  return Math.max(warp, weft)
}

export function createWeaveTexture() {
  const pixels = new Uint8Array(WEAVE_SIZE * WEAVE_SIZE * 4)
  for (let row = 0; row < WEAVE_SIZE; row++) {
    for (let column = 0; column < WEAVE_SIZE; column++) {
      const slopeX = weaveHeight(column + 1, row) - weaveHeight(column - 1, row)
      const slopeY = weaveHeight(column, row + 1) - weaveHeight(column, row - 1)
      const index = (row * WEAVE_SIZE + column) * 4
      pixels[index] = Math.min(Math.max(127.5 + slopeX * 480, 0), 255)
      pixels[index + 1] = Math.min(Math.max(127.5 + slopeY * 480, 0), 255)
      pixels[index + 2] = Math.min(weaveHeight(column, row), 1) * 255
      pixels[index + 3] = 255
    }
  }
  return finishTexture(new DataTexture(pixels, WEAVE_SIZE, WEAVE_SIZE, RGBAFormat, UnsignedByteType), 8)
}

export function createPrintTexture(pixels: Uint8ClampedArray<ArrayBuffer>, size: number) {
  const texture = new DataTexture(new Uint8Array(pixels.buffer), size, size, RGBAFormat, UnsignedByteType)
  texture.colorSpace = SRGBColorSpace
  return finishTexture(texture, 16)
}

export function createCreaseTexture(pixels: Uint8ClampedArray<ArrayBuffer>, size: number) {
  return finishTexture(new DataTexture(new Uint8Array(pixels.buffer), size, size, RGBAFormat, UnsignedByteType), 8)
}

export function createBlankTexture() {
  return finishTexture(new DataTexture(new Uint8Array([90, 90, 110, 0]), 1, 1, RGBAFormat, UnsignedByteType), 1)
}
