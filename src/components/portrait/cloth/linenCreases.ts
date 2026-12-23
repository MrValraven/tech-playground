import { createGrowthNoise } from './growthNoise'

export const CREASE_SIZE = 512
const CREASE_CELLS = 64

export function pressCreases() {
  const noise = createGrowthNoise(311)
  const heights = new Float32Array(CREASE_SIZE * CREASE_SIZE)
  const ridge = (across: number, along: number) => (1 - Math.min(Math.abs(noise(across, along)) * 1.9, 1)) ** 2.2
  for (let row = 0; row < CREASE_SIZE; row++) {
    for (let column = 0; column < CREASE_SIZE; column++) {
      const across = (column / CREASE_SIZE) * CREASE_CELLS
      const along = (row / CREASE_SIZE) * CREASE_CELLS
      const quarterAcross = across / 8
      const quarterAlong = along / 8
      const bendAcross = noise(quarterAcross * 2, quarterAlong * 2) * 0.55
      const bendAlong = noise(quarterAcross * 2 + 32, quarterAlong * 2 + 32) * 0.55
      heights[row * CREASE_SIZE + column] =
        ridge(quarterAcross + bendAcross, quarterAlong + bendAlong) * 1 +
        ridge(quarterAcross * 2 + bendAlong + 16, quarterAlong * 2 + bendAcross) * 0.5 +
        ridge(quarterAcross * 4 + bendAcross * 1.4, quarterAlong * 4 + bendAlong * 1.4 + 16) * 0.22
    }
  }
  const pixels = new Uint8ClampedArray(CREASE_SIZE * CREASE_SIZE * 4)
  const heightAt = (column: number, row: number) =>
    heights[((row + CREASE_SIZE) % CREASE_SIZE) * CREASE_SIZE + ((column + CREASE_SIZE) % CREASE_SIZE)]
  for (let row = 0; row < CREASE_SIZE; row++) {
    for (let column = 0; column < CREASE_SIZE; column++) {
      const index = (row * CREASE_SIZE + column) * 4
      pixels[index] = 127.5 + (heightAt(column + 1, row) - heightAt(column - 1, row)) * 420
      pixels[index + 1] = 127.5 + (heightAt(column, row + 1) - heightAt(column, row - 1)) * 420
      pixels[index + 2] = heightAt(column, row) * 150
      pixels[index + 3] = 255
    }
  }
  return pixels
}
