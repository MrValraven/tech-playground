import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three'
import { CARD_MESSAGE } from '../message'
import { CARD_SIZE } from '../wrapping/card'

const PIXELS_WIDE = 1400
const PIXELS_HIGH = Math.round((PIXELS_WIDE * CARD_SIZE.height) / CARD_SIZE.width)
const MARGIN = 120
const INK = '#24080f'
const INK_SPREAD = 0.022
const PAPER = '#fbf3ea'
const FONT_FAMILY = "Cormorant, Georgia, 'Times New Roman', serif"

function wrapWords(context: CanvasRenderingContext2D, text: string, widest: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word
    if (line && context.measureText(longer).width > widest) {
      lines.push(line)
      line = word
    } else {
      line = longer
    }
  }
  if (line) lines.push(line)
  return lines
}

function fitWords(context: CanvasRenderingContext2D, text: string, widest: number, tallest: number, largest: number) {
  for (let size = largest; size > 28; size -= 4) {
    context.font = `500 ${size}px ${FONT_FAMILY}`
    const lines = text.split('\n').flatMap((paragraph) => wrapWords(context, paragraph, widest))
    const isFitting =
      lines.length * size * 1.22 <= tallest && lines.every((line) => context.measureText(line).width <= widest)
    if (isFitting) return { lines, size }
  }
  return { lines: wrapWords(context, text, widest), size: 28 }
}

function drawCentred(
  context: CanvasRenderingContext2D,
  block: { lines: string[]; size: number },
  middle: number,
) {
  context.font = `500 ${block.size}px ${FONT_FAMILY}`
  const lineHeight = block.size * 1.22
  const firstLine = middle - ((block.lines.length - 1) * lineHeight) / 2
  context.lineWidth = block.size * INK_SPREAD
  block.lines.forEach((line, index) => {
    context.fillText(line, PIXELS_WIDE / 2, firstLine + index * lineHeight)
    context.strokeText(line, PIXELS_WIDE / 2, firstLine + index * lineHeight)
  })
}

function drawMessage(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context) return
  const widest = PIXELS_WIDE - MARGIN * 2
  context.fillStyle = PAPER
  context.fillRect(0, 0, PIXELS_WIDE, PIXELS_HIGH)
  context.strokeStyle = 'rgba(84, 52, 58, 0.28)'
  context.lineWidth = 3
  context.strokeRect(46, 46, PIXELS_WIDE - 92, PIXELS_HIGH - 92)
  context.fillStyle = INK
  context.strokeStyle = INK
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  drawCentred(context, fitWords(context, CARD_MESSAGE.greeting, widest, 250, 204), PIXELS_HIGH * 0.33)
  drawCentred(context, fitWords(context, CARD_MESSAGE.words, widest, 320, 116), PIXELS_HIGH * 0.66)
}

export function createCardFace() {
  const canvas = document.createElement('canvas')
  canvas.width = PIXELS_WIDE
  canvas.height = PIXELS_HIGH
  drawMessage(canvas)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = NoColorSpace
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = 8
  document.fonts
    .load(`500 100px Cormorant`)
    .then(() => {
      drawMessage(canvas)
      texture.needsUpdate = true
    })
    .catch(() => undefined)
  return texture
}
