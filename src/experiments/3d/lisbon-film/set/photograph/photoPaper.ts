import type { BufferGeometry } from 'three'
import { paintBlotches, paintTexture } from '../../../alfama-tram/canvasPaint'
import type { Painter } from '../../../alfama-tram/canvasPaint'
import { createRandom, randomBetween } from '../../../alfama-tram/random'
import { sheet, smooth } from '../terrace/shapeTools'
import { PRINT } from './printing'

const paintBack: Painter = (context, size) => {
  context.fillStyle = '#e4d6b8'
  context.fillRect(0, 0, size, size)
  paintBlotches(context, size, 77, ['#f3e8cf', '#c7ab7c', '#d9c39a', '#b8986a'], 130, 40)
  const random = createRandom(29)
  for (let fibre = 0; fibre < 900; fibre++) {
    context.strokeStyle = random() > 0.5 ? 'rgba(120, 90, 50, 0.1)' : 'rgba(255, 250, 235, 0.16)'
    context.lineWidth = 1
    const x = random() * size
    const y = random() * size
    context.beginPath()
    context.moveTo(x, y)
    context.quadraticCurveTo(x + randomBetween(random, -9, 9), y + randomBetween(random, -9, 9), x + randomBetween(random, -20, 20), y + randomBetween(random, -20, 20))
    context.stroke()
  }
  context.scale(size / 12, size / 9)
  for (const [x, y] of [[0.9, 0.9], [11.1, 0.85], [0.95, 8.1], [11.05, 8.15]]) {
    context.fillStyle = 'rgba(132, 92, 44, 0.2)'
    context.beginPath()
    context.ellipse(x, y, 0.62, 0.5, 0, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = 'rgba(244, 232, 205, 0.42)'
    context.beginPath()
    context.ellipse(x + 0.08, y + 0.05, 0.4, 0.3, 0, 0, Math.PI * 2)
    context.fill()
  }
  context.lineCap = 'round'
  const pencil = (points: [number, number][], width = 0.028) => {
    for (const [shift, opacity] of [[0, 0.34], [0.012, 0.2]]) {
      context.strokeStyle = `rgba(62, 60, 66, ${opacity})`
      context.lineWidth = width
      context.beginPath()
      points.forEach(([x, y], index) => (index === 0 ? context.moveTo(x + shift, y - shift) : context.lineTo(x + shift, y - shift)))
      context.stroke()
    }
  }
  const loops = (left: number, base: number, count: number, height: number) =>
    pencil(
      Array.from({ length: count * 16 }, (_, step) => {
        const turn = (step / 16) * Math.PI * 2
        const grown = height * (0.62 + 0.38 * Math.sin(step * 0.071 + left))
        return [left + (step / 16) * 0.24 + Math.sin(turn) * 0.11, base - (1 - Math.cos(turn)) * grown * 0.5]
      })
    )
  loops(6.4, 5.95, 9, 0.34)
  loops(6.9, 6.75, 7, 0.28)
  pencil(Array.from({ length: 20 }, (_, step) => [6.6 + step * 0.13, 7.1 + Math.sin(step * 0.5) * 0.03]))
  const petals = Array.from({ length: 121 }, (_, step): [number, number] => {
    const turn = (step / 120) * Math.PI * 2
    const reach = 0.3 * Math.abs(Math.cos(turn * 2.5)) + 0.07
    return [3.1 + Math.cos(turn) * reach, 5.7 + Math.sin(turn) * reach]
  })
  pencil(petals)
  pencil(Array.from({ length: 16 }, (_, step) => [3.14 + Math.sin(step * 0.16) * 0.13, 6.05 + step * 0.062]))
}

export const paintBackOfPrint = () => {
  const texture = paintTexture(paintBack, { size: 1024 })
  texture.repeat.set(1, -1)
  return texture
}

export function curlHeight(across: number, along: number) {
  const x = across - 0.5
  const z = along - 0.5
  const bow = x * x * 0.0115 + z * z * 0.0035
  const liftedCorner = Math.max(0, x - z * 0.85 - 0.52) ** 1.5 * 0.021
  const oppositeCorner = Math.max(0, -x + z * 0.9 - 0.62) ** 1.5 * 0.018
  const ripple = 0.0004 * Math.sin(across * 9 + along * 5)
  return 0.0008 + bow + liftedCorner + oppositeCorner + ripple * smooth(Math.abs(x) + Math.abs(z), 0, 0.6)
}

export function cutPrintPaper(): BufferGeometry {
  return sheet(56, 44, (across, down, target) => target.set((across - 0.5) * PRINT.width, curlHeight(across, down), (down - 0.5) * PRINT.height), { uvDown: -1 })
}
