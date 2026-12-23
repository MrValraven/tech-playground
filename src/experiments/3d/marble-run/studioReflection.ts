import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three'

const WIDTH = 1024
const HEIGHT = 512

const SOFTBOXES = [
  { left: 0.06, top: 0.16, width: 0.13, height: 0.24 },
  { left: 0.31, top: 0.1, width: 0.07, height: 0.33 },
  { left: 0.56, top: 0.18, width: 0.16, height: 0.2 },
  { left: 0.83, top: 0.12, width: 0.06, height: 0.32 },
]

type GradientStop = readonly [position: number, color: string]

const SOFT_STUDIO: readonly GradientStop[] = [
  [0, '#ffffff'],
  [0.14, '#cfe6f3'],
  [0.4, '#8fb6cc'],
  [0.49, '#7ea3b8'],
  [0.55, '#34526b'],
  [0.68, '#6f8fa5'],
  [1, '#b4ccd9'],
]

const CONTRASTING_STUDIO: readonly GradientStop[] = [
  [0, '#ffffff'],
  [0.12, '#b9d9ea'],
  [0.38, '#5e92b2'],
  [0.47, '#1d3f5e'],
  [0.52, '#0d1c2c'],
  [0.6, '#3a2118'],
  [0.78, '#7b4a30'],
  [1, '#54301e'],
]

export const createSoftReflection = () => createStudioReflection(SOFT_STUDIO)
export const createContrastingReflection = () => createStudioReflection(CONTRASTING_STUDIO)

function createStudioReflection(stops: readonly GradientStop[]) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The steel finish needs a 2D canvas context, and this browser refused to create one.')
  const backdrop = context.createLinearGradient(0, 0, 0, HEIGHT)
  for (const [position, color] of stops) backdrop.addColorStop(position, color)
  context.fillStyle = backdrop
  context.fillRect(0, 0, WIDTH, HEIGHT)
  context.shadowColor = '#ffffff'
  context.shadowBlur = 14
  context.fillStyle = '#ffffff'
  for (const { left, top, width, height } of SOFTBOXES) {
    context.fillRect(left * WIDTH, top * HEIGHT, width * WIDTH, height * HEIGHT)
  }
  const reflection = new CanvasTexture(canvas)
  reflection.mapping = EquirectangularReflectionMapping
  reflection.colorSpace = SRGBColorSpace
  return reflection
}
