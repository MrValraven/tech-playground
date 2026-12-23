import type { Painter } from './canvasPaint'
import { createRandom, randomBetween } from './random'

export const paintRiverPanel: Painter = (context, size) => {
  const cobalt = '#1f4a94'
  const wash = context.createLinearGradient(0, 0, 0, size)
  wash.addColorStop(0, '#c4d8ec')
  wash.addColorStop(0.45, '#f4f4ec')
  wash.addColorStop(0.56, '#a9c4e2')
  wash.addColorStop(1, '#5f88bf')
  context.fillStyle = wash
  context.fillRect(0, 0, size, size)
  const random = createRandom(1755)
  const horizon = size * 0.56
  for (let hill = 0; hill < 3; hill++) {
    context.fillStyle = ['#b2cbe6', '#86a9d3', '#5c86bf'][hill]
    context.beginPath()
    context.moveTo(0, horizon)
    for (let x = 0; x <= size; x += 8) {
      const swell = Math.sin((x / size) * (4 + hill * 2) + hill * 1.9) * 0.5 + 0.5
      context.lineTo(x, horizon - size * (0.05 + swell * (0.16 - hill * 0.035)))
    }
    context.lineTo(size, horizon)
    context.fill()
  }
  for (let house = 0; house < 46; house++) {
    const x = randomBetween(random, 0.05, 0.95) * size
    const height = randomBetween(random, 0.03, 0.085) * size
    const width = size * 0.024
    context.fillStyle = house % 3 === 0 ? '#f4f4ec' : '#dbe6f1'
    context.fillRect(x, horizon - height, width, height)
    context.fillStyle = cobalt
    context.fillRect(x - 2, horizon - height - 5, width + 4, 6)
    context.fillRect(x + width * 0.36, horizon - height * 0.6, width * 0.22, height * 0.24)
  }
  context.strokeStyle = cobalt
  context.lineWidth = 3
  for (let ripple = 0; ripple < 90; ripple++) {
    const x = random() * size
    const y = randomBetween(random, horizon + 8, size * 0.94)
    const length = randomBetween(random, 14, 52)
    context.globalAlpha = 0.45
    context.beginPath()
    context.moveTo(x, y)
    context.quadraticCurveTo(x + length / 2, y - 7, x + length, y)
    context.stroke()
  }
  context.globalAlpha = 1
  const drawShip = (centerX: number, waterline: number, scale: number) => {
    context.save()
    context.translate(centerX, waterline)
    context.scale(scale * 0.5, scale)
    context.fillStyle = cobalt
    context.beginPath()
    context.moveTo(-150, -46)
    context.quadraticCurveTo(-120, 22, -60, 26)
    context.lineTo(90, 26)
    context.quadraticCurveTo(140, 12, 166, -62)
    context.quadraticCurveTo(60, -26, -150, -46)
    context.fill()
    for (const [mast, height, width] of [[-78, 190, 74], [10, 250, 96], [96, 180, 66]]) {
      context.fillRect(mast - 3, -height, 6, height)
      context.fillStyle = '#f7f6ee'
      context.strokeStyle = cobalt
      context.lineWidth = 6
      for (const [low, high] of [[0.16, 0.52], [0.56, 0.86]]) {
        context.beginPath()
        context.moveTo(mast - width / 2, -height * high)
        context.lineTo(mast + width / 2, -height * high)
        context.quadraticCurveTo(mast + width * 0.86, -height * ((low + high) / 2), mast + width / 2, -height * low)
        context.lineTo(mast - width / 2, -height * low)
        context.quadraticCurveTo(mast - width * 0.16, -height * ((low + high) / 2), mast - width / 2, -height * high)
        context.fill()
        context.stroke()
      }
      context.fillStyle = cobalt
    }
    context.restore()
  }
  drawShip(size * 0.47, size * 0.79, 1.5)
  drawShip(size * 0.8, size * 0.63, 0.55)
  drawShip(size * 0.16, size * 0.66, 0.7)
  context.strokeStyle = cobalt
  context.lineWidth = 16
  context.strokeRect(24, 40, size - 48, size - 80)
  context.lineWidth = 5
  context.strokeRect(44, 76, size - 88, size - 152)
  context.strokeStyle = '#8fa2b8'
  context.lineWidth = 1.5
  for (let line = 1; line < 16; line++) {
    context.beginPath()
    context.moveTo((line / 16) * size, 0)
    context.lineTo((line / 16) * size, size)
    context.stroke()
  }
  for (let line = 1; line < 8; line++) {
    context.beginPath()
    context.moveTo(0, (line / 8) * size)
    context.lineTo(size, (line / 8) * size)
    context.stroke()
  }
}
