import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { createRandom, pickFrom, randomBetween } from './random'

export type Painter = (context: CanvasRenderingContext2D, size: number) => void

interface TextureOptions {
  size?: number
  metres?: number
  isColor?: boolean
}

export function paintTexture(paint: Painter, { size = 512, metres = 1, isColor = true }: TextureOptions = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Alfama paints its tiles on a 2D canvas, and this browser refused to create one.')
  paint(context, size)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(1 / metres, 1 / metres)
  texture.anisotropy = 16
  if (isColor) texture.colorSpace = SRGBColorSpace
  return texture
}

export function fillPolygon(context: CanvasRenderingContext2D, color: string, points: [number, number][]) {
  context.fillStyle = color
  context.beginPath()
  points.forEach(([x, y], index) => (index === 0 ? context.moveTo(x, y) : context.lineTo(x, y)))
  context.closePath()
  context.fill()
}

export function fillDisc(context: CanvasRenderingContext2D, color: string, x: number, y: number, radius: number) {
  context.fillStyle = color
  context.beginPath()
  context.arc(x, y, radius, 0, Math.PI * 2)
  context.fill()
}

export function fillPetal(
  context: CanvasRenderingContext2D,
  color: string,
  angle: number,
  from: number,
  to: number,
  width: number
) {
  context.save()
  context.rotate(angle)
  context.fillStyle = color
  context.beginPath()
  context.moveTo(from, 0)
  context.quadraticCurveTo((from + to) / 2, width, to, 0)
  context.quadraticCurveTo((from + to) / 2, -width, from, 0)
  context.fill()
  context.restore()
}

export function paintQuarters(context: CanvasRenderingContext2D, size: number, paintQuarter: () => void) {
  for (let quarter = 0; quarter < 4; quarter++) {
    context.save()
    context.translate(size / 2, size / 2)
    context.rotate((quarter * Math.PI) / 2)
    context.beginPath()
    context.rect(0, 0, size / 2, size / 2)
    context.clip()
    paintQuarter()
    context.restore()
  }
}

export function paintTileJoints(context: CanvasRenderingContext2D, size: number, color: string, width: number) {
  context.strokeStyle = color
  context.lineWidth = width
  for (const line of [0, size / 2, size]) {
    context.beginPath()
    context.moveTo(line, 0)
    context.lineTo(line, size)
    context.moveTo(0, line)
    context.lineTo(size, line)
    context.stroke()
  }
}

export function paintBlotches(
  context: CanvasRenderingContext2D,
  size: number,
  seed: number,
  colors: readonly string[],
  count: number,
  opacity: number
) {
  const random = createRandom(seed)
  for (let blotch = 0; blotch < count; blotch++) {
    const x = random() * size
    const y = random() * size
    const radius = randomBetween(random, size * 0.01, size * 0.16)
    const color = pickFrom(random, colors)
    for (const offsetX of [-size, 0, size]) {
      for (const offsetY of [-size, 0, size]) {
        const gradient = context.createRadialGradient(x + offsetX, y + offsetY, 0, x + offsetX, y + offsetY, radius)
        gradient.addColorStop(0, `${color}${opacity.toString(16).padStart(2, '0')}`)
        gradient.addColorStop(1, `${color}00`)
        context.fillStyle = gradient
        context.fillRect(x + offsetX - radius, y + offsetY - radius, radius * 2, radius * 2)
      }
    }
  }
}
