import { fillPolygon, paintBlotches } from './canvasPaint'
import type { Painter } from './canvasPaint'
import { createRandom, pickFrom, randomBetween } from './random'

type StoneShade = (acrossShare: number, alongShare: number) => boolean

const isWaveStoneDark: StoneShade = (acrossShare, alongShare) => {
  const swell = Math.sin(acrossShare * Math.PI * 2) * 0.13
  const band = (((alongShare * 2 + swell * 2) % 1) + 1) % 1
  return band > 0.5
}

const isBorderStoneDark: StoneShade = (acrossShare, alongShare) => {
  const fromMiddle = Math.abs(alongShare - 0.5)
  const step = Math.abs(((acrossShare * 2) % 1) - 0.5)
  const isLine = fromMiddle > 0.33 && fromMiddle < 0.4
  const isDiamond = fromMiddle + step * 0.9 < 0.24
  const isHeart = fromMiddle + step * 0.9 < 0.09
  return isLine || (isDiamond && !isHeart)
}

const LIGHT_STONES = ['#efe9dc', '#e4dccb', '#f5f0e5', '#dbd2c0', '#e9e1d0']
const DARK_STONES = ['#34363a', '#3f4146', '#2b2d31', '#494a4e']

function paintMosaic(isDark: StoneShade, stonesPerSide: number, isRelief: boolean): Painter {
  return (context, size) => {
    const random = createRandom(77)
    const spacing = size / stonesPerSide
    context.fillStyle = isRelief ? '#000000' : '#a89c86'
    context.fillRect(0, 0, size, size)
    for (let row = 0; row < stonesPerSide; row++) {
      for (let column = 0; column < stonesPerSide; column++) {
        const isDarkStone = isDark((column + 0.5) / stonesPerSide, (row + 0.5) / stonesPerSide)
        const shade = pickFrom(random, isDarkStone ? DARK_STONES : LIGHT_STONES)
        const reliefLevel = Math.round(randomBetween(random, 170, 255))
        const corner = (offsetX: number, offsetY: number): [number, number] => [
          (column + offsetX) * spacing + randomBetween(random, -0.09, 0.09) * spacing,
          (row + offsetY) * spacing + randomBetween(random, -0.09, 0.09) * spacing,
        ]
        fillPolygon(context, isRelief ? `rgb(${reliefLevel} ${reliefLevel} ${reliefLevel})` : shade, [
          corner(0.09, 0.09),
          corner(0.91, 0.09),
          corner(0.91, 0.91),
          corner(0.09, 0.91),
        ])
      }
    }
  }
}

export const paintStrata: Painter = (context, size) => {
  const random = createRandom(41)
  const shades = ['#b3a695', '#bdb1a0', '#a99b89', '#c6baa9', '#b8ab99', '#9d8f7e']
  context.fillStyle = '#b5a896'
  context.fillRect(0, 0, size, size)
  let top = 0
  while (top < size) {
    const thickness = randomBetween(random, size * 0.03, size * 0.12)
    const phase = random() * Math.PI * 2
    context.fillStyle = pickFrom(random, shades)
    context.beginPath()
    context.moveTo(0, size)
    for (let x = 0; x <= size; x += 8) {
      const swell = Math.sin((x / size) * Math.PI * 2 + phase) * size * 0.012
      const ripple = Math.sin((x / size) * Math.PI * 6 + phase * 2) * size * 0.004
      context.lineTo(x, top + swell + ripple)
    }
    context.lineTo(size, size)
    context.fill()
    top += thickness
  }
  for (let pebble = 0; pebble < 170; pebble++) {
    context.fillStyle = pickFrom(random, ['#d2c7b6', '#8f8272', '#cabeac', '#9b8d7b'])
    context.beginPath()
    context.ellipse(
      random() * size,
      random() * size,
      randomBetween(random, 3, 11),
      randomBetween(random, 2, 6),
      0,
      0,
      Math.PI * 2
    )
    context.fill()
  }
}

export const paintMosaicWaves = (isRelief: boolean) => paintMosaic(isWaveStoneDark, 36, isRelief)
export const paintMosaicBorder = (isRelief: boolean) => paintMosaic(isBorderStoneDark, 20, isRelief)

const COBBLE_SHADES = ['#8d8983', '#9a958d', '#7c7974', '#a59f95', '#858079', '#95979a', '#ada69a']

export const paintCobbles =
  (isRelief: boolean): Painter =>
  (context, size) => {
    const random = createRandom(1147)
    const stonesPerSide = 18
    const spacing = size / stonesPerSide
    context.fillStyle = isRelief ? '#000000' : '#5f594f'
    context.fillRect(0, 0, size, size)
    for (let row = 0; row < stonesPerSide; row++) {
      for (let column = 0; column < stonesPerSide; column++) {
        const shade = pickFrom(random, COBBLE_SHADES)
        const level = Math.round(randomBetween(random, 160, 255))
        const inset = randomBetween(random, 0.05, 0.1) * spacing
        const left = column * spacing + inset + (row % 2 === 0 ? 0 : spacing / 2)
        const side = spacing - inset * 2
        for (const wrap of [0, -size]) {
          context.fillStyle = isRelief ? `rgb(${level} ${level} ${level})` : shade
          context.beginPath()
          context.roundRect(left + wrap, row * spacing + inset, side, side, spacing * 0.2)
          context.fill()
        }
      }
    }
  }

export const paintMeadow: Painter = (context, size) => {
  context.fillStyle = '#e9e6da'
  context.fillRect(0, 0, size, size)
  paintBlotches(context, size, 63, ['#ffffff', '#c3c0a5', '#d8d5bd', '#aaa88c'], 300, 60)
  const random = createRandom(64)
  for (let blade = 0; blade < 5200; blade++) {
    context.fillStyle = pickFrom(random, ['#ffffff66', '#8f936a55', '#d9d8b066', '#77805566'])
    context.fillRect(random() * size, random() * size, randomBetween(random, 1, 3), randomBetween(random, 3, 11))
  }
}

export const paintAshlar =
  (isRelief: boolean): Painter =>
  (context, size) => {
    const random = createRandom(1147)
    const courses = 8
    const courseHeight = size / courses
    context.fillStyle = isRelief ? '#202020' : '#b3a183'
    context.fillRect(0, 0, size, size)
    for (let course = 0; course < courses; course++) {
      const blocks = 5
      const shift = random() * 0.8
      for (let index = 0; index < blocks; index++) {
        const width = size / blocks
        const shade = pickFrom(random, ['#e8dabd', '#dfcfae', '#f0e4c9', '#d6c4a0', '#e4d3b3', '#cfbd9b'])
        const level = Math.round(randomBetween(random, 170, 255))
        for (const wrap of [0, -size]) {
          context.fillStyle = isRelief ? `rgb(${level} ${level} ${level})` : shade
          context.fillRect((index + shift) * width + 2 + wrap, course * courseHeight + 2, width - 4, courseHeight - 4)
        }
      }
    }
    if (!isRelief) paintBlotches(context, size, 91, ['#fff6e2', '#8d7a5c', '#a99672'], 160, 46)
  }
