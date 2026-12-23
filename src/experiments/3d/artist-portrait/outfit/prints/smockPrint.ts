import { createPrintCanvas, grey, shiftTone, strokeBetween, strokeChance } from './printCanvas'
import type { PrintCanvas } from './printCanvas'

export const SMOCK_GROUND = '#e6d5bd'
const PAINTS = ['#1c4fd0', '#e2401c', '#f2b410', '#0e8a6c', '#f6f1e4', '#1c4fd0', '#e2401c', '#0e8a6c', '#d8668a', '#23306b'] as const

type Context = OffscreenCanvasRenderingContext2D

function bristles(context: Context, isRelief: boolean, rank: number, color: string, length: number, breadth: number, bow: number, dryness: number) {
  const count = Math.round(34 * breadth * 6)
  for (let bristle = 0; bristle < count; bristle++) {
    const across = (bristle / (count - 1) - 0.5) * breadth
    const edge = Math.abs(bristle / (count - 1) - 0.5) * 2
    const load = strokeBetween(0.35, 1) * (1 - edge * edge * 0.3)
    context.strokeStyle = isRelief ? grey(rank) : shiftTone(color, strokeBetween(-0.18, 0.2), strokeBetween(-0.4, 0.4))
    context.lineWidth = (breadth / count) * strokeBetween(1, 2.4)
    context.globalAlpha = strokeBetween(0.75, 1)
    let along = strokeBetween(-0.04, 0.02)
    while (along < load) {
      const run = strokeBetween(0.1, 0.5) * (1 - dryness * along)
      const stop = Math.min(along + run, load)
      const bowAt = (share: number) => across + bow * Math.sin(share * Math.PI)
      context.beginPath()
      context.moveTo(along * length, bowAt(along))
      context.quadraticCurveTo(((along + stop) / 2) * length, bowAt((along + stop) / 2), stop * length, bowAt(stop))
      context.stroke()
      along = stop + strokeBetween(0, 0.12) * dryness * (0.4 + along * 2)
    }
  }
}

function blob(context: Context, reach: number) {
  context.beginPath()
  for (let step = 0; step <= 18; step++) {
    const turn = (step / 18) * Math.PI * 2
    const distance = reach * (1 + 0.16 * Math.sin(turn * 3 + reach * 40) + 0.09 * Math.sin(turn * 7 + 2))
    context.lineTo(Math.cos(turn) * distance, Math.sin(turn) * distance)
  }
  context.closePath()
  context.fill()
}

interface MarkSpot {
  x: number
  y: number
  rank: number
  color: string
}

function smear(print: PrintCanvas, { x, y, rank, color }: MarkSpot, size: number) {
  const breadth = print.between(0.22, 0.6)
  const bow = print.between(-0.3, 0.3)
  const second = print.pick(PAINTS)
  const isMixed = print.random() < 0.5
  print.mark({ x, y, turn: print.between(0, 6.28), scale: size, reach: 1.5 }, (context, isRelief) => {
    context.translate(-0.5, 0)
    bristles(context, isRelief, rank, color, 1, breadth, bow, 1)
    if (!isMixed) return
    context.translate(strokeBetween(-0.1, 0.25), breadth * strokeBetween(-0.3, 0.4))
    context.rotate(strokeBetween(-0.3, 0.3))
    bristles(context, isRelief, rank, second, 0.8, breadth * 0.45, bow, 1)
  })
}

function rub(print: PrintCanvas, { x, y, rank, color }: MarkSpot, size: number) {
  const stretch = print.between(0.35, 0.7)
  print.mark({ x, y, turn: print.between(0, 6.28), scale: size, reach: 1.4 }, (context, isRelief) => {
    for (let thread = 0; thread < 260; thread++) {
      const across = strokeBetween(-1, 1)
      const falloff = 1 - across * across
      const start = strokeBetween(-0.9, 0.5) * falloff
      context.globalAlpha = isRelief ? 1 : strokeBetween(0.25, 0.8) * falloff
      context.strokeStyle = isRelief ? grey(rank) : shiftTone(color, strokeBetween(-0.1, 0.35))
      context.lineWidth = strokeBetween(0.004, 0.016)
      context.beginPath()
      context.moveTo(start, across * stretch)
      context.lineTo(start + strokeBetween(0.04, 0.4) * falloff, across * stretch + strokeBetween(-0.02, 0.02))
      context.stroke()
    }
  })
}

function drip(print: PrintCanvas, { x, y, rank, color }: MarkSpot, size: number) {
  const length = print.between(0.35, 1.1)
  const breadth = print.between(0.016, 0.034)
  print.mark({ x, y, turn: print.between(-0.1, 0.1), scale: size, reach: 1.4 }, (context, isRelief) => {
    context.fillStyle = isRelief ? grey(rank) : color
    blob(context, breadth * 2.6)
    context.beginPath()
    context.moveTo(-breadth * 1.5, 0)
    context.bezierCurveTo(-breadth * 0.4, length * 0.2, -breadth * 0.55, length * 0.7, -breadth * 0.7, length)
    context.arc(0, length, breadth * 0.95, Math.PI, 0, true)
    context.bezierCurveTo(breadth * 0.5, length * 0.7, breadth * 0.45, length * 0.25, breadth * 1.4, 0)
    context.closePath()
    context.fill()
    if (isRelief) return
    context.globalAlpha = 0.4
    context.strokeStyle = shiftTone(color, 0.4)
    context.lineWidth = breadth * 0.35
    context.beginPath()
    context.moveTo(-breadth * 0.4, 0)
    context.quadraticCurveTo(-breadth * 0.2, length * 0.5, -breadth * 0.4, length)
    context.stroke()
  })
}

function fingerWipe(print: PrintCanvas, { x, y, rank, color }: MarkSpot, size: number) {
  const fingers = 3 + Math.floor(print.random() * 2)
  print.mark({ x, y, turn: print.between(-0.8, 0.8) + 1.5, scale: size, reach: 1.5 }, (context, isRelief) => {
    for (let finger = 0; finger < fingers; finger++) {
      context.save()
      context.translate(-0.5 + strokeBetween(-0.09, 0.09), (finger - (fingers - 1) / 2) * 0.19)
      context.rotate(strokeBetween(-0.07, 0.07))
      bristles(context, isRelief, rank, color, strokeBetween(0.55, 1.1), strokeBetween(0.1, 0.16), 0.05, 0.75)
      context.restore()
    }
  })
}

function spatter(print: PrintCanvas, { x, y, rank, color }: MarkSpot, size: number) {
  print.mark({ x, y, turn: print.between(0, 6.28), scale: size, reach: 1.5 }, (context, isRelief) => {
    context.fillStyle = isRelief ? grey(rank) : color
    for (let speck = 0; speck < 26; speck++) {
      const distance = Math.pow(strokeChance(), 0.8) * 1.2
      const heading = strokeBetween(-0.8, 0.8)
      const radius = strokeBetween(0.006, 0.036) * (1.4 - distance)
      context.beginPath()
      context.ellipse(Math.cos(heading) * distance, Math.sin(heading) * distance, radius * 1.6, radius, heading, 0, Math.PI * 2)
      context.fill()
    }
  })
}

const CLUSTERS = 22
const MARKS_PER_CLUSTER = 9

export function paintSmock() {
  const print = createPrintCanvas(SMOCK_GROUND, 71, true)
  for (let stain = 0; stain < 46; stain++) {
    const color = print.pick(['#cbb598', '#f0e2cc', '#d3bfa3', '#d8c6ad'])
    print.mark({ x: print.random(), y: print.random(), turn: print.random() * 6, scale: print.between(90, 260), reach: 1.2 }, (context, isRelief) => {
      if (isRelief) return
      const gradient = context.createRadialGradient(0, 0, 0.1, 0, 0, 1)
      gradient.addColorStop(0, `${color}66`)
      gradient.addColorStop(0.75, `${color}55`)
      gradient.addColorStop(1, `${color}00`)
      context.fillStyle = gradient
      context.fillRect(-1, -1, 2, 2)
    })
  }
  for (let cluster = 0; cluster < CLUSTERS; cluster++) {
    const centreX = ((cluster % 5) + print.between(0.1, 0.9)) / 5
    const centreY = (Math.floor(cluster / 5) + print.between(0.1, 0.9)) / 4.4
    const rank = print.between(0.2, 0.62)
    const mainColor = print.pick(PAINTS)
    for (let round = 0; round < MARKS_PER_CLUSTER; round++) {
      const heading = print.between(0, 6.28)
      const reach = print.random() * 0.085
      const spot: MarkSpot = {
        x: centreX + Math.cos(heading) * reach,
        y: centreY + Math.sin(heading) * reach,
        rank: Math.min(rank + print.between(0, 0.2), 0.9),
        color: print.random() < 0.45 ? mainColor : print.pick(PAINTS),
      }
      const chance = print.random()
      if (chance < 0.34) smear(print, spot, print.between(110, 300))
      else if (chance < 0.52) rub(print, spot, print.between(110, 260))
      else if (chance < 0.68) fingerWipe(print, spot, print.between(140, 230))
      else if (chance < 0.86) drip(print, spot, print.between(120, 240))
      else spatter(print, { ...spot, rank: print.between(0.4, 1) }, print.between(90, 260))
    }
  }
  for (let round = 0; round < 44; round++) {
    const spot = { x: print.random(), y: print.random(), rank: print.between(0.45, 1), color: print.pick(PAINTS) }
    spatter(print, spot, print.between(60, 170))
  }
  return print.finish()
}
