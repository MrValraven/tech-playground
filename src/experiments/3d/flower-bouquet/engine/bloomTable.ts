import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three'
import type { Matrix4 } from 'three'

const TEXELS_PER_BLOOM = 4

export interface BloomState {
  matrix: Matrix4
  openness: number
  flutter: number
  seed: number
  attachment: number
}

export class BloomTable {
  readonly texture: DataTexture
  private readonly numbers: Float32Array

  constructor(bloomCount: number) {
    this.numbers = new Float32Array(Math.max(1, bloomCount) * TEXELS_PER_BLOOM * 4)
    this.texture = new DataTexture(this.numbers, TEXELS_PER_BLOOM, Math.max(1, bloomCount), RGBAFormat, FloatType)
    this.texture.minFilter = NearestFilter
    this.texture.magFilter = NearestFilter
  }

  write(index: number, bloom: BloomState) {
    const { elements } = bloom.matrix
    const start = index * TEXELS_PER_BLOOM * 4
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 4; column++) {
        this.numbers[start + row * 4 + column] = elements[column * 4 + row]
      }
    }
    this.numbers[start + 12] = bloom.openness
    this.numbers[start + 13] = bloom.flutter
    this.numbers[start + 14] = bloom.seed
    this.numbers[start + 15] = bloom.attachment
  }

  commit() {
    this.texture.needsUpdate = true
  }
}
