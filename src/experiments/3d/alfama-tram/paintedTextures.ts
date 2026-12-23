import { paintBlotches, paintTexture } from './canvasPaint'
import type { Painter } from './canvasPaint'
import { paintAshlar, paintCobbles, paintMeadow, paintMosaicBorder, paintMosaicWaves, paintStrata } from './groundPatterns'
import { createRandom, randomBetween } from './random'
import { paintRiverPanel } from './riverPanel'
import {
  paintCobaltRosette,
  paintCrimsonLeaf,
  paintDiamondPoint,
  paintGlazeRelief,
  paintGreenLozenge,
  paintHoneyStar,
  paintInkGarland,
  paintLinkedRings,
  paintSeaWave,
} from './tilePatterns'

export { paintTexture }

const paintPlaster: Painter = (context, size) => {
  context.fillStyle = '#f4f1ec'
  context.fillRect(0, 0, size, size)
  paintBlotches(context, size, 11, ['#ffffff', '#cfc6b9', '#e2dbd0', '#b9b0a3'], 260, 38)
}

const paintStone: Painter = (context, size) => {
  context.fillStyle = '#e6ddcc'
  context.fillRect(0, 0, size, size)
  paintBlotches(context, size, 23, ['#fff7e8', '#b5a68e', '#cbbda6', '#a4947c'], 420, 70)
}

const paintGrain: Painter = (context, size) => {
  context.fillStyle = '#808080'
  context.fillRect(0, 0, size, size)
  const random = createRandom(5)
  for (let speck = 0; speck < 5200; speck++) {
    context.fillStyle = random() > 0.5 ? '#9a9a9a80' : '#60606080'
    const width = randomBetween(random, 1, 5)
    context.fillRect(random() * size, random() * size, width, randomBetween(random, 1, 4))
  }
}

const paintWindowByDay: Painter = (context, size) => {
  const depth = context.createLinearGradient(0, 0, 0, size)
  depth.addColorStop(0, '#6f8899')
  depth.addColorStop(0.4, '#3a4a56')
  depth.addColorStop(1, '#1f2830')
  context.fillStyle = depth
  context.fillRect(0, 0, size, size)
  for (let fold = 0; fold < 12; fold++) {
    const width = size * 0.045
    const isLeft = fold < 6
    const left = isLeft ? fold * width : size - (fold - 5) * width
    context.fillStyle = fold % 2 === 0 ? '#c9c4b6' : '#a19d92'
    context.fillRect(left, 0, width, size)
  }
}

const paintWindowInterior: Painter = (context, size) => {
  const glow = context.createLinearGradient(0, 0, 0, size)
  glow.addColorStop(0, '#ffe2ad')
  glow.addColorStop(0.45, '#ffc678')
  glow.addColorStop(1, '#a85b26')
  context.fillStyle = glow
  context.fillRect(0, 0, size, size)
  for (const side of [0, 1]) {
    for (let fold = 0; fold < 6; fold++) {
      const width = size * 0.052
      const left = side === 0 ? fold * width : size - (fold + 1) * width
      context.fillStyle = fold % 2 === 0 ? '#fff0d2' : '#e3b981'
      context.fillRect(left, 0, width, size)
    }
  }
}

const tileOptions = { metres: 0.66 }

export const textures = {
  cobaltRosette: paintTexture(paintCobaltRosette, tileOptions),
  greenLozenge: paintTexture(paintGreenLozenge, tileOptions),
  diamondPoint: paintTexture(paintDiamondPoint, tileOptions),
  linkedRings: paintTexture(paintLinkedRings, tileOptions),
  crimsonLeaf: paintTexture(paintCrimsonLeaf, tileOptions),
  honeyStar: paintTexture(paintHoneyStar, tileOptions),
  seaWave: paintTexture(paintSeaWave, tileOptions),
  inkGarland: paintTexture(paintInkGarland, tileOptions),
  glazeRelief: paintTexture(paintGlazeRelief, { ...tileOptions, isColor: false }),
  plaster: paintTexture(paintPlaster, { metres: 5 }),
  stone: paintTexture(paintStone, { metres: 2.4 }),
  grain: paintTexture(paintGrain, { metres: 1.2, isColor: false }),
  waves: paintTexture(paintMosaicWaves(false), { size: 1024, metres: 2.7 }),
  wavesRelief: paintTexture(paintMosaicWaves(true), { size: 1024, metres: 2.7, isColor: false }),
  border: paintTexture(paintMosaicBorder(false), { metres: 1.3 }),
  borderRelief: paintTexture(paintMosaicBorder(true), { metres: 1.3, isColor: false }),
  cobbles: paintTexture(paintCobbles(false), { metres: 2.4 }),
  cobblesRelief: paintTexture(paintCobbles(true), { metres: 2.4, isColor: false }),
  meadow: paintTexture(paintMeadow, { metres: 5 }),
  ashlar: paintTexture(paintAshlar(false), { size: 1024, metres: 4.2 }),
  ashlarRelief: paintTexture(paintAshlar(true), { size: 1024, metres: 4.2, isColor: false }),
  strata: paintTexture(paintStrata, { size: 1024, metres: 7 }),
  riverPanel: paintTexture(paintRiverPanel, { size: 1024 }),
  windowByDay: paintTexture(paintWindowByDay, { size: 128 }),
  windowInterior: paintTexture(paintWindowInterior, { size: 128 }),
}
