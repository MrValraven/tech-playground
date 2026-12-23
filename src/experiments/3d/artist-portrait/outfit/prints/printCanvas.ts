import { createRandom } from '../../../../../components/portrait/sculpt/random'

export const PRINT_SIZE = 2048

export type Spot = readonly [x: number, y: number]

export interface MarkPlace {
  x: number
  y: number
  turn: number
  scale: number
  reach?: number
}

export interface PrintCanvas {
  random: () => number
  between: (low: number, high: number) => number
  pick: <Choice>(choices: readonly Choice[]) => Choice
  mark: (place: MarkPlace, paint: (context: OffscreenCanvasRenderingContext2D, isRelief: boolean) => void) => void
  finish: () => Uint8ClampedArray<ArrayBuffer>
}

function openContext(fill: string) {
  const context = new OffscreenCanvas(PRINT_SIZE, PRINT_SIZE).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('The coat prints need an offscreen 2D canvas, and this browser refused to create one.')
  context.fillStyle = fill
  context.fillRect(0, 0, PRINT_SIZE, PRINT_SIZE)
  context.lineCap = 'round'
  context.lineJoin = 'round'
  return context
}

export function createPrintCanvas(ground: string, seed: number, hasRelief = false): PrintCanvas {
  const pigment = openContext(ground)
  const relief = hasRelief ? openContext('#000000') : null
  const random = createRandom(seed)
  let markSeed = seed * 977

  const mark: PrintCanvas['mark'] = ({ x, y, turn, scale, reach = 1.3 }, paint) => {
    const radius = reach * scale
    markSeed++
    for (let row = -1; row <= 1; row++) {
      for (let column = -1; column <= 1; column++) {
        const centreX = (x + column) * PRINT_SIZE
        const centreY = (y + row) * PRINT_SIZE
        if (centreX + radius < 0 || centreX - radius > PRINT_SIZE || centreY + radius < 0 || centreY - radius > PRINT_SIZE) continue
        for (const context of [pigment, relief]) {
          if (!context) continue
          strokeRandom = createRandom(markSeed)
          context.save()
          context.translate(centreX, centreY)
          context.rotate(turn)
          context.scale(scale, scale)
          paint(context, context === relief)
          context.restore()
        }
      }
    }
  }

  const finish = () => {
    const pixels = pigment.getImageData(0, 0, PRINT_SIZE, PRINT_SIZE).data
    if (!relief) return pixels
    const heights = relief.getImageData(0, 0, PRINT_SIZE, PRINT_SIZE).data
    for (let index = 0; index < pixels.length; index += 4) pixels[index + 3] = heights[index]
    return pixels
  }

  return {
    random,
    between: (low, high) => low + (high - low) * random(),
    pick: choices => choices[Math.floor(random() * choices.length)],
    mark,
    finish,
  }
}

let strokeRandom = createRandom(1)

export function strokeChance() {
  return strokeRandom()
}

export function strokeBetween(low: number, high: number) {
  return low + (high - low) * strokeRandom()
}

export function shiftTone(color: string, light: number, warmth = 0) {
  const value = Number.parseInt(color.slice(1), 16)
  const shift = (channel: number, extra: number) => Math.max(0, Math.min(255, Math.round(channel * (1 + light) + light * 40 + extra)))
  return `rgb(${shift(value >> 16, warmth * 22)} ${shift((value >> 8) & 255, warmth * 4)} ${shift(value & 255, -warmth * 20)})`
}

export function grey(level: number) {
  const channel = Math.round(Math.max(0, Math.min(1, level)) * 255)
  return `rgb(${channel} ${channel} ${channel})`
}

export function smoothOutline(spots: readonly Spot[], tightness = 1) {
  const path = new Path2D()
  const count = spots.length
  path.moveTo(spots[0][0], spots[0][1])
  for (let index = 0; index < count; index++) {
    const before = spots[(index + count - 1) % count]
    const start = spots[index]
    const end = spots[(index + 1) % count]
    const after = spots[(index + 2) % count]
    const pull = tightness / 6
    path.bezierCurveTo(
      start[0] + (end[0] - before[0]) * pull,
      start[1] + (end[1] - before[1]) * pull,
      end[0] - (after[0] - start[0]) * pull,
      end[1] - (after[1] - start[1]) * pull,
      end[0],
      end[1],
    )
  }
  path.closePath()
  return path
}

export interface BrushLook {
  color: string
  direction: number
  spread: number
  strokes: number
  width: number
  contrast?: number
  dryness?: number
  ground?: string
}

export function brushInside(context: OffscreenCanvasRenderingContext2D, isRelief: boolean, outline: Path2D, look: BrushLook) {
  const { color, direction, spread, strokes, width, contrast = 0.16, dryness = 0.3, ground = '#000000' } = look
  context.save()
  context.clip(outline)
  context.globalAlpha = 1
  context.fillStyle = isRelief ? grey(0.72) : color
  context.fill(outline)
  context.rotate(direction)
  for (let stroke = 0; stroke < strokes; stroke++) {
    const y = strokeBetween(-spread, spread)
    const start = -spread * strokeBetween(0.2, 1.3)
    const end = start + spread * strokeBetween(0.7, 2)
    const bow = strokeBetween(-0.07, 0.07) * spread
    const light = strokeBetween(-contrast, contrast)
    const isDry = strokeChance() < dryness * 0.4
    context.globalAlpha = isDry ? strokeBetween(0.12, 0.4) : strokeBetween(0.12, 0.45)
    context.strokeStyle = isRelief ? grey(isDry ? 0.2 : 0.72 + light * 1.4) : isDry ? ground : shiftTone(color, light, strokeBetween(-0.5, 0.5))
    context.lineWidth = width * (isDry ? strokeBetween(0.15, 0.4) : strokeBetween(0.3, 1.5))
    context.beginPath()
    context.moveTo(start, y)
    context.quadraticCurveTo((start + end) / 2, y + bow, end, y + bow * strokeBetween(-0.4, 0.6))
    context.stroke()
  }
  context.restore()

  context.save()
  context.globalAlpha = 0.55
  context.strokeStyle = isRelief ? grey(0) : ground
  for (let pass = 0; pass < 3; pass++) {
    context.lineWidth = width * strokeBetween(0.12, 0.3)
    context.setLineDash([strokeBetween(0.02, 0.12), strokeBetween(0.08, 0.5), strokeBetween(0.01, 0.05), strokeBetween(0.1, 0.4)])
    context.lineDashOffset = strokeBetween(0, 3)
    context.stroke(outline)
  }
  context.restore()
}
