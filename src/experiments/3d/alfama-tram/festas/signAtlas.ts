import { CanvasTexture, SRGBColorSpace } from 'three'
import { createRandom, randomBetween } from '../random'

const ATLAS_WIDTH = 2048
const ATLAS_HEIGHT = 1024
const LETTERING = 'Georgia, "Times New Roman", serif'
const HANDWRITING = '"Chalkboard SE", "Marker Felt", "Trebuchet MS", sans-serif'

interface Region {
  x: number
  y: number
  width: number
  height: number
}

interface BoardDesign {
  words: string
  field: string
  ink: string
  trim: string
}

const boards = {
  padaria: { words: 'Padaria', field: '#7b2f22', ink: '#f8e3b0', trim: '#e0b04a' },
  tasca: { words: 'Tasca', field: '#1f4d3a', ink: '#f6ead0', trim: '#d9a441' },
  mercearia: { words: 'Mercearia', field: '#f3e6c4', ink: '#8e2a22', trim: '#1f4d3a' },
  ginjinha: { words: 'Ginjinha', field: '#8c1f2e', ink: '#fbeccb', trim: '#e4b450' },
  flores: { words: 'Flores', field: '#f6d9dc', ink: '#9b2758', trim: '#3f7a48' },
  peixaria: { words: 'Peixaria', field: '#1d4f86', ink: '#f5f3ea', trim: '#8fc0dd' },
  frutas: { words: 'Frutas', field: '#f0b63c', ink: '#5b2312', trim: '#b5421f' },
  manjericos: { words: 'Manjericos', field: '#2f6b3b', ink: '#fbf2d2', trim: '#e5574a' },
  sardinhas: { words: 'Sardinhas', field: '#f4efe0', ink: '#1d4f86', trim: '#d1432f' },
  petiscos: { words: 'Petiscos', field: '#24405e', ink: '#f7dd9c', trim: '#c9552e' },
  quiosque: { words: 'Quiosque', field: '#174534', ink: '#f3d48a', trim: '#f3d48a' },
  esplanada: { words: 'Café', field: '#f5ead2', ink: '#3b2a20', trim: '#a8402c' },
  correio: { words: 'Correio', field: '#c4231f', ink: '#fff6e6', trim: '#fff6e6' },
  livraria: { words: 'Livraria', field: '#31465a', ink: '#f2e3c4', trim: '#c79a4b' },
  santos: { words: 'Santos', field: '#e2662f', ink: '#fff3d4', trim: '#fff3d4' },
  fado: { words: 'Fado', field: '#201a24', ink: '#f1d9a6', trim: '#a3283d' },
} satisfies Record<string, BoardDesign>

const menus = {
  menuLunch: ['Hoje há', 'Caldo verde', 'Bacalhau', 'Polvo assado', 'Arroz doce'],
  menuSnacks: ['Petiscos', 'Bifana', 'Pica-pau', 'Azeitonas', 'Queijo fresco'],
  menuGrill: ['Na brasa', 'Sardinhas', 'Pimentos', 'Pão', 'Salada'],
  menuCoffee: ['Café', 'Bica', 'Galão', 'Pastel de nata', 'Limonada'],
}

const verses = {
  verseWindow: ['Manjerico da janela', 'cheira a festa e a verão', 'quem passar por esta rua', 'leva um no coração'],
  verseStairs: ['Subi as escadas da Bica', 'desci as da Mouraria', 'só parei à tua porta', 'para dançar até ser dia'],
  verseTram: ['O elétrico vai cheio', 'e a rua toda a cantar', 'guarda-me um lugar à mesa', 'que eu não demoro a chegar'],
  verseRiver: ['O Tejo pediu à lua', 'uma noite de balões', 'e Alfama acendeu as ruas', 'com os nossos corações'],
}

const prices = {
  priceOrange: ['Laranja', '1,40 €'],
  priceLemon: ['Limão', '1,80 €'],
  priceTomato: ['Tomate', '2,20 €'],
  priceGreens: ['Couve', '1,20 €'],
  priceSardine: ['Sardinha', '6,50 €'],
  priceBass: ['Robalo', '11,90 €'],
  priceFlower: ['Ramo', '4,00 €'],
  priceBasil: ['Manjerico', '3,50 €'],
  priceBread: ['Pão', '1,10 €'],
  pricePeach: ['Pêssego', '2,60 €'],
}

type BoardName = keyof typeof boards
type MenuName = keyof typeof menus
type VerseName = keyof typeof verses
type PriceName = keyof typeof prices
export type SignName = BoardName | MenuName | VerseName | PriceName

export const MENU_NAMES = Object.keys(menus) as MenuName[]
export const VERSE_NAMES = Object.keys(verses) as VerseName[]

const regions = new Map<string, Region>()

function fitText(context: CanvasRenderingContext2D, words: string, size: number, room: number, weight: string, family: string) {
  context.font = `${weight} ${size}px ${family}`
  const width = context.measureText(words).width
  if (width > room) context.font = `${weight} ${Math.floor((size * room) / width)}px ${family}`
}

function paintBoard(context: CanvasRenderingContext2D, { x, y, width, height }: Region, { words, field, ink, trim }: BoardDesign) {
  context.fillStyle = field
  context.fillRect(x, y, width, height)
  context.strokeStyle = trim
  context.lineWidth = 6
  context.strokeRect(x + 11, y + 11, width - 22, height - 22)
  context.lineWidth = 2
  context.strokeRect(x + 19, y + 19, width - 38, height - 38)
  for (const side of [x + 40, x + width - 40]) {
    context.fillStyle = trim
    context.beginPath()
    for (let petal = 0; petal < 8; petal++) {
      const angle = (petal / 8) * Math.PI * 2
      context.moveTo(side, y + height / 2)
      context.arc(side + Math.cos(angle) * 9, y + height / 2 + Math.sin(angle) * 9, 5, 0, Math.PI * 2)
    }
    context.fill()
  }
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  fitText(context, words, 82, width - 138, '700', LETTERING)
  context.fillStyle = trim
  context.globalAlpha = 0.55
  context.fillText(words, x + width / 2 + 3, y + height / 2 + 7)
  context.globalAlpha = 1
  context.fillStyle = ink
  context.fillText(words, x + width / 2, y + height / 2 + 4)
}

function paintMenu(context: CanvasRenderingContext2D, { x, y, width, height }: Region, lines: string[]) {
  const random = createRandom(x + 7)
  context.fillStyle = '#252b29'
  context.fillRect(x, y, width, height)
  context.fillStyle = '#ffffff0a'
  for (let smear = 0; smear < 40; smear++) {
    context.fillRect(
      x + random() * width * 0.8,
      y + random() * height,
      randomBetween(random, 20, 110),
      randomBetween(random, 4, 22)
    )
  }
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  lines.forEach((line, index) => {
    const isTitle = index === 0
    fitText(context, line, isTitle ? 50 : 33, width - 40, isTitle ? '700' : '400', HANDWRITING)
    context.fillStyle = isTitle ? '#ffd873' : ['#f6f1e4', '#f7b9a8', '#cfe6c6', '#bcd9ee'][index - 1]
    context.fillText(line, x + width / 2, y + (isTitle ? 54 : 78 + index * 62))
  })
  context.strokeStyle = '#ffd873'
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(x + 46, y + 94)
  context.quadraticCurveTo(x + width / 2, y + 104, x + width - 46, y + 93)
  context.stroke()
}

function paintVerse(context: CanvasRenderingContext2D, { x, y, width, height }: Region, lines: string[], index: number) {
  context.fillStyle = ['#fff7dc', '#ffe3e0', '#e6f3ff', '#eef7dc'][index]
  context.fillRect(x, y, width, height)
  context.fillStyle = ['#d1432f', '#2f6b3b', '#d1432f', '#1d4f86'][index]
  context.fillRect(x, y, width, 12)
  context.fillRect(x, y + height - 12, width, 12)
  context.fillStyle = '#2a2430'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  lines.forEach((line, row) => {
    fitText(context, line, 24, width - 24, '700', LETTERING)
    context.fillText(line, x + width / 2, y + 42 + row * 36)
  })
}

function paintPrice(context: CanvasRenderingContext2D, { x, y, width, height }: Region, [name, price]: string[]) {
  context.fillStyle = '#fbf6e6'
  context.fillRect(x, y, width, height)
  context.strokeStyle = '#1f4d3a'
  context.lineWidth = 5
  context.strokeRect(x + 5, y + 5, width - 10, height - 10)
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#1f4d3a'
  fitText(context, name, 30, width - 28, '700', HANDWRITING)
  context.fillText(name, x + width / 2, y + 34)
  context.fillStyle = '#c2331f'
  fitText(context, price, 40, width - 28, '700', HANDWRITING)
  context.fillText(price, x + width / 2, y + 74)
}

function paintAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = ATLAS_WIDTH
  canvas.height = ATLAS_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Festas paints its shop signs on a 2D canvas, and this browser refused to create one.')
  const reserve = (name: string, x: number, y: number, width: number, height: number) => {
    const region = { x, y, width, height }
    regions.set(name, region)
    return region
  }
  Object.entries(boards).forEach(([name, design], index) =>
    paintBoard(context, reserve(name, (index % 4) * 512, Math.floor(index / 4) * 128, 512, 128), design)
  )
  Object.entries(menus).forEach(([name, lines], index) =>
    paintMenu(context, reserve(name, index * 256, 512, 256, 384), lines)
  )
  Object.entries(verses).forEach(([name, lines], index) =>
    paintVerse(context, reserve(name, 1024 + index * 256, 512, 256, 192), lines, index)
  )
  Object.entries(prices).forEach(([name, lines], index) =>
    paintPrice(context, reserve(name, 1024 + (index % 5) * 176, 712 + Math.floor(index / 5) * 112, 168, 104), lines)
  )
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 16
  return texture
}

export const signTexture = paintAtlas()

export function signRegion(name: SignName) {
  const region = regions.get(name)
  if (!region) throw new Error(`Festas: the sign "${name}" was never painted on the sign sheet.`)
  const inset = 1.5
  return {
    left: (region.x + inset) / ATLAS_WIDTH,
    right: (region.x + region.width - inset) / ATLAS_WIDTH,
    top: 1 - (region.y + inset) / ATLAS_HEIGHT,
    bottom: 1 - (region.y + region.height - inset) / ATLAS_HEIGHT,
  }
}
