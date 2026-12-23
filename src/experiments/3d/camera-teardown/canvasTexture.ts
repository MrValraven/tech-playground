import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

export const ENGRAVING_FONT = '"DIN Alternate", "Avenir Next", "Helvetica Neue", Arial, sans-serif'

export type PaintCanvas = (context: CanvasRenderingContext2D, width: number, height: number) => void

export function createSeededRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function createPaintedCanvas(width: number, height: number, paint: PaintCanvas) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The camera engravings need a 2D canvas context, and this browser refused to create one.')
  paint(context, width, height)
  return canvas
}

export function createColorTexture(width: number, height: number, paint: PaintCanvas) {
  const texture = new CanvasTexture(createPaintedCanvas(width, height, paint))
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 16
  return texture
}

function createNormalTexture(size: number, unitsPerTile: number, strength: number, heights: Float32Array) {
  const canvas = createPaintedCanvas(size, size, context => {
    const image = context.createImageData(size, size)
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const left = heights[row * size + ((column + size - 1) % size)]
        const right = heights[row * size + ((column + 1) % size)]
        const above = heights[((row + size - 1) % size) * size + column]
        const below = heights[((row + 1) % size) * size + column]
        const slopeX = (left - right) * strength
        const slopeY = (below - above) * strength
        const length = Math.hypot(slopeX, slopeY, 1)
        const pixel = (row * size + column) * 4
        image.data[pixel] = (slopeX / length) * 127 + 128
        image.data[pixel + 1] = (slopeY / length) * 127 + 128
        image.data[pixel + 2] = (1 / length) * 127 + 128
        image.data[pixel + 3] = 255
      }
    }
    context.putImageData(image, 0, 0)
  })
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(1 / unitsPerTile, 1 / unitsPerTile)
  texture.anisotropy = 16
  return texture
}

export function createPebbleNormalTexture() {
  const size = 512
  const cellCount = 18
  const cellSize = size / cellCount
  const random = createSeededRandom(41)
  const centers = Array.from({ length: cellCount * cellCount }, () => [random() * 0.8 + 0.1, random() * 0.8 + 0.1])
  const heights = new Float32Array(size * size)
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const cellColumn = Math.floor(column / cellSize)
      const cellRow = Math.floor(row / cellSize)
      let nearest = 9
      let second = 9
      for (let rowStep = -1; rowStep <= 1; rowStep++) {
        for (let columnStep = -1; columnStep <= 1; columnStep++) {
          const wrappedRow = (cellRow + rowStep + cellCount) % cellCount
          const wrappedColumn = (cellColumn + columnStep + cellCount) % cellCount
          const [centerX, centerY] = centers[wrappedRow * cellCount + wrappedColumn]
          const distance = Math.hypot(
            cellColumn + columnStep + centerX - column / cellSize,
            cellRow + rowStep + centerY - row / cellSize
          )
          if (distance < nearest) {
            second = nearest
            nearest = distance
          } else if (distance < second) second = distance
        }
      }
      const groove = Math.min(1, (second - nearest) * 1.9)
      heights[row * size + column] = Math.sqrt(groove) - nearest * nearest * 0.35
    }
  }
  return createNormalTexture(size, 2.1, 5, heights)
}

export function createGrainNormalTexture() {
  const size = 256
  const random = createSeededRandom(7)
  const noise = Float32Array.from({ length: size * size }, random)
  return createNormalTexture(size, 1.6, 0.5, noise)
}
