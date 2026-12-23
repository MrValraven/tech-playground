import { brushInside, createPrintCanvas, grey, shiftTone, smoothOutline, strokeBetween, strokeChance } from './printCanvas'
import type { PrintCanvas, Spot } from './printCanvas'

export const GARDEN_GROUND = '#1c0d1f'
const GOLD = '#d9a441'
const INKS = { coral: '#ef5b3f', rose: '#f08a72', plum: '#8c2f63', violet: '#6b4a9c', lilac: '#b59ad6', sage: '#7f9a6c', moss: '#4a6b4c', cream: '#f5dcb8' } as const

type Context = OffscreenCanvasRenderingContext2D

function drawGold(context: Context, isRelief: boolean, width: number, trace: () => void) {
  context.strokeStyle = isRelief ? grey(1) : GOLD
  context.lineWidth = width
  context.globalAlpha = 0.95
  context.beginPath()
  trace()
  context.stroke()
}

function paintPetal(context: Context, isRelief: boolean, outline: Path2D, color: string, deep: string, length: number) {
  context.save()
  context.clip(outline)
  context.fillStyle = isRelief ? grey(0.62) : color
  context.fill(outline)
  for (let stroke = 0; stroke < 70; stroke++) {
    const heading = -Math.PI / 2 + strokeBetween(-0.95, 0.95)
    const isDeep = strokeChance() < 0.5
    const start = isDeep ? 0 : length * strokeBetween(0.35, 0.7)
    const end = isDeep ? length * strokeBetween(0.3, 0.75) : length * strokeBetween(0.85, 1.2)
    context.globalAlpha = strokeBetween(0.16, 0.5)
    context.strokeStyle = isRelief ? grey(strokeBetween(0.5, 0.8)) : isDeep ? deep : shiftTone(color, strokeBetween(0.02, 0.28), 0.4)
    context.lineWidth = strokeBetween(0.012, 0.055)
    context.beginPath()
    context.moveTo(Math.cos(heading) * start, Math.sin(heading) * start)
    context.quadraticCurveTo(
      Math.cos(heading + 0.12) * (start + end) * 0.5,
      Math.sin(heading + 0.12) * (start + end) * 0.5,
      Math.cos(heading) * end,
      Math.sin(heading) * end,
    )
    context.stroke()
  }
  context.restore()
}

function poppyPetalSpots(breadth: number, length: number): Spot[] {
  const ruffle = () => strokeBetween(-0.05, 0.05)
  return [
    [0, 0.05],
    [-breadth * 0.62, -length * 0.3 + ruffle()],
    [-breadth + ruffle(), -length * 0.68],
    [-breadth * 0.66, -length * 0.97 + ruffle()],
    [-breadth * 0.2, -length * 0.93 + ruffle()],
    [breadth * 0.15, -length * 1.04 + ruffle()],
    [breadth * 0.62, -length * 0.95 + ruffle()],
    [breadth + ruffle(), -length * 0.62],
    [breadth * 0.58, -length * 0.26],
  ]
}

function paintPoppy(context: Context, isRelief: boolean, color: string, deep: string) {
  for (const [turn, breadth, length] of [[2.5, 0.62, 0.86], [-2.3, 0.6, 0.8], [1.15, 0.6, 0.84], [-1.05, 0.62, 0.88], [0.05, 0.7, 0.98]] as const) {
    context.save()
    context.rotate(turn)
    const outline = smoothOutline(poppyPetalSpots(breadth, length))
    paintPetal(context, isRelief, outline, color, deep, length)
    context.strokeStyle = isRelief ? grey(0.2) : deep
    context.globalAlpha = 0.5
    context.lineWidth = 0.018
    context.stroke(outline)
    context.restore()
  }
  context.globalAlpha = 1
  context.fillStyle = isRelief ? grey(0.4) : '#160a18'
  context.beginPath()
  context.ellipse(0, 0, 0.2, 0.18, 0, 0, Math.PI * 2)
  context.fill()
  for (let stamen = 0; stamen < 34; stamen++) {
    const heading = (stamen / 34) * Math.PI * 2 + strokeBetween(-0.06, 0.06)
    const reach = strokeBetween(0.24, 0.38)
    context.strokeStyle = isRelief ? grey(0.5) : '#1f0f22'
    context.lineWidth = 0.012
    context.beginPath()
    context.moveTo(Math.cos(heading) * 0.14, Math.sin(heading) * 0.14)
    context.lineTo(Math.cos(heading) * reach, Math.sin(heading) * reach)
    context.stroke()
    context.fillStyle = isRelief ? grey(1) : GOLD
    context.beginPath()
    context.arc(Math.cos(heading) * reach, Math.sin(heading) * reach, 0.022, 0, Math.PI * 2)
    context.fill()
  }
  context.fillStyle = isRelief ? grey(0.7) : INKS.sage
  context.beginPath()
  context.arc(0, 0, 0.085, 0, Math.PI * 2)
  context.fill()
}

function paintIris(context: Context, isRelief: boolean, color: string, deep: string) {
  const petals: [turn: number, breadth: number, length: number, tone: string][] = [
    [-0.42, 0.28, 0.9, color],
    [0.42, 0.28, 0.9, color],
    [0, 0.3, 1.02, shiftToHex(color)],
    [-2.05, 0.36, 0.84, deep],
    [2.05, 0.36, 0.84, deep],
    [Math.PI, 0.4, 0.98, deep],
  ]
  for (const [turn, breadth, length, tone] of petals) {
    context.save()
    context.rotate(turn)
    const outline = smoothOutline([
      [0, 0.04],
      [-breadth * 0.45, -length * 0.3],
      [-breadth, -length * 0.66],
      [-breadth * 0.55, -length * 0.95],
      [0, -length],
      [breadth * 0.55, -length * 0.93],
      [breadth, -length * 0.62],
      [breadth * 0.42, -length * 0.28],
    ])
    paintPetal(context, isRelief, outline, tone, '#2a1240', length)
    context.strokeStyle = isRelief ? grey(1) : GOLD
    context.globalAlpha = 0.75
    context.lineWidth = 0.014
    context.stroke(outline)
    if (Math.abs(turn) > 1.5) {
      context.globalAlpha = 0.95
      context.strokeStyle = isRelief ? grey(0.95) : '#f0b83e'
      context.lineWidth = 0.05
      context.beginPath()
      context.moveTo(0, -0.06)
      context.quadraticCurveTo(0.03, -length * 0.25, 0, -length * 0.46)
      context.stroke()
    }
    context.restore()
  }
}

function shiftToHex(color: string) {
  const value = Number.parseInt(color.slice(1), 16)
  const lift = (channel: number) => Math.min(255, Math.round(channel * 1.18 + 14))
  return `#${((lift(value >> 16) << 16) | (lift((value >> 8) & 255) << 8) | lift(value & 255)).toString(16).padStart(6, '0')}`
}

function paintLeaf(context: Context, isRelief: boolean, color: string, breadth: number) {
  const outline = smoothOutline([
    [0, 1],
    [-breadth * 0.7, 0.5],
    [-breadth, -0.05],
    [-breadth * 0.55, -0.6],
    [0.04, -1.05],
    [breadth * 0.5, -0.55],
    [breadth, 0],
    [breadth * 0.66, 0.55],
  ])
  brushInside(context, isRelief, outline, { color, direction: 1.35, spread: 1.05, strokes: 60, width: 0.06, contrast: 0.26, dryness: 0.25, ground: GARDEN_GROUND })
  drawGold(context, isRelief, 0.02, () => {
    context.moveTo(0, 1.05)
    context.quadraticCurveTo(-0.05, 0, 0.03, -0.92)
    for (let vein = 0; vein < 5; vein++) {
      const y = 0.62 - vein * 0.31
      const reach = breadth * (0.82 - Math.abs(vein - 1.8) * 0.12)
      for (const side of [-1, 1]) {
        context.moveTo(0, y)
        context.quadraticCurveTo(side * reach * 0.5, y - 0.08, side * reach, y - 0.28)
      }
    }
  })
}

function paintMoth(context: Context, isRelief: boolean) {
  for (const side of [-1, 1]) {
    context.save()
    context.scale(side, 1)
    const lower = smoothOutline([[0.05, 0.1], [0.42, 0.18], [0.66, 0.5], [0.46, 0.86], [0.2, 0.62]])
    paintPetal(context, isRelief, lower, INKS.rose, INKS.plum, 0.9)
    const upper = smoothOutline([[0.04, -0.12], [0.4, -0.55], [1.02, -0.72], [1.06, -0.36], [0.72, 0.1], [0.3, 0.24], [0.05, 0.14]])
    paintPetal(context, isRelief, upper, INKS.cream, '#a8623c', 1)
    drawGold(context, isRelief, 0.022, () => {
      context.moveTo(0.08, -0.05)
      context.quadraticCurveTo(0.5, -0.4, 1, -0.6)
      context.moveTo(0.1, 0.02)
      context.quadraticCurveTo(0.5, -0.15, 0.94, -0.3)
      context.moveTo(0.3, 0.32)
      context.quadraticCurveTo(0.45, 0.45, 0.5, 0.74)
    })
    context.fillStyle = isRelief ? grey(0.4) : '#2a1030'
    context.beginPath()
    context.ellipse(0.62, -0.32, 0.1, 0.085, 0.3, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = isRelief ? grey(1) : GOLD
    context.beginPath()
    context.arc(0.62, -0.32, 0.036, 0, Math.PI * 2)
    context.fill()
    drawGold(context, isRelief, 0.02, () => {
      context.moveTo(0.03, -0.3)
      context.quadraticCurveTo(0.12, -0.62, 0.3, -0.76)
    })
    context.restore()
  }
  context.globalAlpha = 1
  context.fillStyle = isRelief ? grey(0.6) : '#c98a4e'
  context.beginPath()
  context.ellipse(0, 0.12, 0.085, 0.42, 0, 0, Math.PI * 2)
  context.fill()
}

const FLOWERS = [
  ['poppy', 0.2, 0.17, 0.13, 0.3],
  ['iris', 0.52, 0.12, 0.12, -0.35],
  ['poppy', 0.82, 0.24, 0.115, -0.9],
  ['iris', 0.1, 0.5, 0.115, 0.6],
  ['poppy', 0.44, 0.45, 0.145, 2.1],
  ['iris', 0.77, 0.56, 0.125, 0.25],
  ['poppy', 0.22, 0.8, 0.12, -0.4],
  ['iris', 0.52, 0.78, 0.115, 2.7],
  ['poppy', 0.86, 0.85, 0.135, 1.2],
] as const

function scatterLeaves(print: PrintCanvas) {
  for (const [, x, y, size, turn] of FLOWERS) {
    const count = 4 + Math.floor(print.random() * 3)
    for (let leaf = 0; leaf < count; leaf++) {
      const heading = turn + (leaf / count) * Math.PI * 2 + print.between(-0.3, 0.3)
      const reach = size * print.between(1.05, 1.35)
      const color = print.pick([INKS.sage, INKS.moss, INKS.sage, INKS.plum])
      const breadth = print.between(0.26, 0.4)
      print.mark(
        { x: x + Math.sin(heading) * reach, y: y - Math.cos(heading) * reach, turn: heading + print.between(-0.35, 0.35), scale: size * print.between(0.6, 0.85) * 2048 },
        (context, isRelief) => paintLeaf(context, isRelief, color, breadth),
      )
    }
  }
}

function trailStems(print: PrintCanvas) {
  for (let stem = 0; stem < 26; stem++) {
    const bend = print.between(-0.5, 0.5)
    print.mark({ x: print.random(), y: print.random(), turn: print.between(0, 6.28), scale: print.between(170, 300), reach: 1.2 }, (context, isRelief) => {
      drawGold(context, isRelief, 0.013, () => {
        context.moveTo(0, 1)
        context.bezierCurveTo(bend, 0.4, -bend, -0.3, bend * 0.4, -1)
      })
      for (let bud = 0; bud < 9; bud++) {
        const share = bud / 9
        const side = bud % 2 === 0 ? 1 : -1
        const x = bend * 0.6 * Math.sin(share * Math.PI * 2) * 0.6
        const y = 0.8 - share * 1.8
        context.fillStyle = isRelief ? grey(0.7) : bud % 3 === 0 ? INKS.rose : INKS.sage
        context.globalAlpha = 0.9
        context.beginPath()
        context.ellipse(x + side * 0.09, y - 0.05, 0.035, 0.085, side * 0.7, 0, Math.PI * 2)
        context.fill()
      }
    })
  }
}

export function paintGarden() {
  const print = createPrintCanvas(GARDEN_GROUND, 23)
  for (let wash = 0; wash < 60; wash++) {
    const color = print.pick(['#26102b', '#150a1a', '#2c1230', '#1a1026'])
    print.mark({ x: print.random(), y: print.random(), turn: print.random() * 6.28, scale: print.between(120, 300), reach: 1.2 }, (context, isRelief) => {
      if (isRelief) return
      context.globalAlpha = 0.35
      context.strokeStyle = color
      context.lineWidth = 0.5
      context.beginPath()
      context.moveTo(-0.8, 0)
      context.quadraticCurveTo(0, 0.4, 0.8, 0)
      context.stroke()
    })
  }
  trailStems(print)
  scatterLeaves(print)
  FLOWERS.forEach(([kind, x, y, size, turn], index) => {
    print.mark({ x, y, turn, scale: size * 2048 }, (context, isRelief) => {
      if (kind === 'poppy') paintPoppy(context, isRelief, index % 4 === 0 ? INKS.coral : INKS.rose, index % 4 === 0 ? '#8e1f2a' : '#a63447')
      else paintIris(context, isRelief, index % 4 === 1 ? INKS.lilac : '#8d6cc4', index % 4 === 1 ? INKS.violet : INKS.plum)
    })
  })
  for (const [x, y, size, turn] of [[0.36, 0.27, 0.075, 0.5], [0.66, 0.37, 0.065, -0.6], [0.02, 0.98, 0.07, 0.9]]) {
    print.mark({ x, y, turn, scale: size * 2048 }, (context, isRelief) => paintMoth(context, isRelief))
  }
  for (let fleck = 0; fleck < 170; fleck++) {
    print.mark({ x: print.random(), y: print.random(), turn: 0, scale: print.between(2.5, 6), reach: 1 }, (context, isRelief) => {
      context.fillStyle = isRelief ? grey(1) : GOLD
      context.beginPath()
      context.arc(0, 0, 1, 0, Math.PI * 2)
      context.fill()
    })
  }
  return print.finish()
}
