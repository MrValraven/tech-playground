import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial } from 'three'
import type { MeshStandardMaterialParameters } from 'three'
import { paintBlotches, paintTexture } from '../../../alfama-tram/canvasPaint'
import type { Painter } from '../../../alfama-tram/canvasPaint'
import { catchLanternLight } from '../../../alfama-tram/lanternLight'
import { createRandom, randomBetween } from '../../../alfama-tram/random'

const paintGrain: Painter = (context, size) => {
  context.fillStyle = '#e9e2d6'
  context.fillRect(0, 0, size, size)
  const random = createRandom(31)
  for (let fibre = 0; fibre < 900; fibre++) {
    const x = random() * size
    const from = random() * size
    const length = randomBetween(random, size * 0.12, size * 0.9)
    const lean = randomBetween(random, -5, 5)
    context.strokeStyle = random() > 0.45 ? `rgba(96, 66, 38, ${randomBetween(random, 0.06, 0.3)})` : `rgba(255, 250, 238, ${randomBetween(random, 0.1, 0.42)})`
    context.lineWidth = randomBetween(random, 0.6, 2.8)
    for (const wrap of [0, -size]) {
      context.beginPath()
      context.moveTo(x, from + wrap)
      context.bezierCurveTo(x + lean, from + wrap + length * 0.3, x - lean, from + wrap + length * 0.7, x, from + wrap + length)
      context.stroke()
    }
  }
  for (let pore = 0; pore < 420; pore++) {
    context.fillStyle = `rgba(58, 36, 20, ${randomBetween(random, 0.15, 0.5)})`
    context.fillRect(random() * size, random() * size, randomBetween(random, 1, 2), randomBetween(random, 5, 22))
  }
}

const paintWeave: Painter = (context, size) => {
  const threads = 64
  const step = size / threads
  const random = createRandom(47)
  context.fillStyle = '#d5d2ca'
  context.fillRect(0, 0, size, size)
  for (let row = 0; row < threads; row++) {
    for (let column = 0; column < threads; column++) {
      const isOver = (row + column) % 2 === 0
      const light = Math.round(randomBetween(random, 226, 255))
      context.fillStyle = `rgb(${light}, ${light}, ${light - 4})`
      const long = step * 1.12
      const thick = step * randomBetween(random, 0.66, 0.84)
      if (isOver) context.fillRect(column * step, row * step + (step - thick) / 2, long, thick)
      else context.fillRect(column * step + (step - thick) / 2, row * step, thick, long)
    }
  }
}

const paintTwill: Painter = (context, size) => {
  context.fillStyle = '#c4c6cc'
  context.fillRect(0, 0, size, size)
  paintBlotches(context, size, 71, ['#ffffff', '#9a9da8'], 60, 26)
  const ribs = 48
  const step = size / ribs
  const random = createRandom(53)
  for (let rib = -ribs; rib < ribs; rib++) {
    for (let piece = 0; piece < ribs; piece++) {
      const light = Math.round(randomBetween(random, 208, 255))
      context.strokeStyle = `rgb(${light}, ${light}, ${light})`
      context.lineWidth = step * 0.52
      const x = (rib + piece) * step
      const y = size - piece * step
      context.beginPath()
      context.moveTo(x, y)
      context.lineTo(x + step * 0.92, y - step * 0.92)
      context.stroke()
    }
  }
}

const paintMajolica: Painter = (context, size) => {
  const cobalt = '#27508f'
  const wash = '#7d9dca'
  const honey = '#dba548'
  const random = createRandom(97)
  context.fillStyle = '#f4f0e4'
  context.fillRect(0, 0, size, size)
  const line = (level: number, width: number, color: string) => {
    context.fillStyle = color
    context.beginPath()
    context.moveTo(0, (level - width) * size)
    for (let step = 0; step <= 40; step++) context.lineTo((step / 40) * size, (level - width + Math.sin((step / 40) * Math.PI * 6) * 0.0016) * size)
    for (let step = 40; step >= 0; step--) context.lineTo((step / 40) * size, (level + Math.sin((step / 40) * Math.PI * 4) * 0.0018) * size)
    context.fill()
  }
  line(0.075, 0.075, cobalt)
  for (const [level, width] of [[0.2, 0.017], [0.79, 0.014], [0.9, 0.014], [1, 0.045]]) line(level, width, cobalt)
  const leaf = (x: number, y: number, angle: number, length: number, width: number, color: string) => {
    context.save()
    context.translate(x * size, y * size)
    context.rotate(angle)
    context.fillStyle = color
    context.beginPath()
    context.moveTo(0, 0)
    context.quadraticCurveTo(length * size * 0.45, -width * size, length * size, 0)
    context.quadraticCurveTo(length * size * 0.45, width * size, 0, 0)
    context.fill()
    context.restore()
  }
  for (let mark = 0; mark < 24; mark++) {
    leaf((mark + 0.15) / 24, 0.128, 0, 0.03, 0.02, mark % 2 === 0 ? cobalt : wash)
    leaf((mark + 0.5) / 24, 0.875, -Math.PI / 2, 0.055, 0.012, cobalt)
  }
  const motifs = 4
  for (let motif = 0; motif < motifs; motif++) {
    const x = (motif + 0.5) / motifs
    for (let petal = 0; petal < 8; petal++) {
      const angle = (petal / 8) * Math.PI * 2 + 0.2
      leaf(x, 0.49, angle, 0.098, 0.034, wash)
      leaf(x, 0.49, angle, 0.088 + random() * 0.006, 0.019, cobalt)
    }
    context.fillStyle = honey
    context.beginPath()
    context.arc(x * size, 0.49 * size, 0.019 * size, 0, Math.PI * 2)
    context.fill()
    const vine = x + 0.5 / motifs
    for (const wrap of [0, -1]) {
      context.strokeStyle = cobalt
      context.lineWidth = size * 0.006
      context.beginPath()
      context.moveTo((vine + wrap) * size, 0.24 * size)
      context.bezierCurveTo((vine + wrap + 0.035) * size, 0.4 * size, (vine + wrap - 0.035) * size, 0.6 * size, (vine + wrap) * size, 0.755 * size)
      context.stroke()
      for (let pair = 0; pair < 6; pair++) {
        const level = 0.29 + pair * 0.08
        const bend = Math.sin((level - 0.24) * 12) * 0.012
        leaf(vine + wrap + bend, level, 0.55, 0.05, 0.014, pair % 2 === 0 ? cobalt : wash)
        leaf(vine + wrap + bend, level + 0.02, Math.PI - 0.55, 0.05, 0.014, pair % 2 === 0 ? wash : cobalt)
      }
    }
  }
}

export const terraceTextures = {
  grain: paintTexture(paintGrain),
  grainRelief: paintTexture(paintGrain, { isColor: false }),
  weave: paintTexture(paintWeave),
  weaveRelief: paintTexture(paintWeave, { isColor: false }),
  twill: paintTexture(paintTwill),
  twillRelief: paintTexture(paintTwill, { isColor: false }),
}

const { grain, grainRelief, weave, weaveRelief, twill, twillRelief } = terraceTextures

const lit = <Material extends MeshStandardMaterial>(material: Material) => {
  catchLanternLight(material)
  return material
}

const painted = (parameters: MeshStandardMaterialParameters) => lit(new MeshStandardMaterial({ vertexColors: true, ...parameters }))

export const terraceFinishes = {
  wood: painted({ map: grain, bumpMap: grainRelief, bumpScale: 1.6, roughness: 0.68 }),
  paintwork: painted({ bumpMap: grainRelief, bumpScale: 1.1, roughness: 0.55 }),
  gilt: painted({ color: '#f2c665', roughness: 0.26, metalness: 1 }),
  wicker: painted({ map: grain, bumpMap: grainRelief, bumpScale: 1.2, roughness: 0.56 }),
  cotton: painted({ map: weave, bumpMap: weaveRelief, bumpScale: 0.8, roughness: 0.95, side: DoubleSide }),
  cloth: painted({ map: twill, bumpMap: twillRelief, bumpScale: 0.5, roughness: 0.86, side: DoubleSide }),
  metal: painted({ roughness: 0.27, metalness: 0.95 }),
  glaze: lit(new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12 })),
  majolica: lit(new MeshPhysicalMaterial({ vertexColors: true, map: paintTexture(paintMajolica, { size: 1024 }), roughness: 0.24, clearcoat: 0.7, clearcoatRoughness: 0.12 })),
  clay: painted({ roughness: 0.88 }),
  foliage: painted({ roughness: 0.6, side: DoubleSide }),
  petal: painted({ roughness: 0.78, side: DoubleSide }),
  polish: lit(new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, side: DoubleSide })),
}

export type TerraceFinish = keyof typeof terraceFinishes
