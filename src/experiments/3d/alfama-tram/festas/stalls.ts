import { CylinderGeometry, IcosahedronGeometry, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import { block, latheProfile } from '../geometryKit'
import { pickFrom, randomBetween } from '../random'
import { STRIPES, hangBulb, raisePosts, standAt, stretchCanopy } from './canopies'
import type { Dressing } from './dressing'
import { VERSE_NAMES } from './signAtlas'
import type { SignName } from './signAtlas'
import { rod } from './workshop'

const COUNTER_WIDTH = 2.4
const COUNTER_HEIGHT = 0.82
const STEP_HEIGHT = 0.2
const FRUIT_RADIUS = 0.043

interface Produce {
  colors: readonly string[]
  stretch?: [number, number, number]
}

const produce = {
  oranges: { colors: ['#f28a1c', '#f5971f', '#ee7d14'] },
  lemons: { colors: ['#f7d32e', '#f3c81f', '#fadc4a'], stretch: [1.28, 0.92, 0.92] },
  tomatoes: { colors: ['#d8321f', '#e3412a', '#c92a1c'], stretch: [1, 0.82, 1] },
  peaches: { colors: ['#f2a36b', '#e9804f', '#f4b77c'] },
  limes: { colors: ['#6da32f', '#84b63e', '#5c9226'], stretch: [1.15, 0.92, 0.92] },
  aubergines: { colors: ['#3d2148', '#4a2856', '#35203f'], stretch: [2, 0.9, 0.9] },
  apples: { colors: ['#b8262b', '#cf3a2f', '#d95a3a'] },
} satisfies Record<string, Produce>

type ProduceName = keyof typeof produce

export function fillWithProduce({ place, random }: Dressing, frame: Matrix4, name: ProduceName) {
  const { colors, stretch = [1, 1, 1] }: Produce = produce[name]
  const spacingX = FRUIT_RADIUS * 2 * Math.max(1, stretch[0] * 0.94)
  const spacingZ = FRUIT_RADIUS * 1.86
  for (const [layer, inset] of [0, 0.045, 0.1].entries()) {
    const reachX = 0.225 - inset
    const reachZ = 0.145 - inset * 0.9
    const columns = Math.floor((reachX * 2) / spacingX) + 1
    const rows = Math.floor((reachZ * 2) / spacingZ) + 1
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = (column - (columns - 1) / 2) * spacingX + randomBetween(random, -0.006, 0.006)
        const z = (row - (rows - 1) / 2) * spacingZ + randomBetween(random, -0.006, 0.006)
        const size = FRUIT_RADIUS * randomBetween(random, 0.92, 1.08)
        const spot = standAt(frame, x, 0.13 + layer * 0.052, z, randomBetween(random, -0.5, 0.5))
        place('fruit', spot.scale(new Vector3(size * stretch[0], size * stretch[1], size * stretch[2])), pickFrom(random, colors))
      }
    }
  }
}

export function fillWithGreens({ place, random }: Dressing, frame: Matrix4, colors: readonly string[], size: number) {
  for (const x of [-0.15, 0, 0.15]) {
    for (const z of [-0.08, 0.08]) {
      const scale = size * randomBetween(random, 0.85, 1.12)
      place('leafyHead', standAt(frame, x, 0.09, z, random() * 6).scale(new Vector3(scale, scale, scale)), pickFrom(random, colors))
    }
  }
}

function tagPrice({ addSign, addFine }: Dressing, frame: Matrix4, name: SignName) {
  addFine(frame, 'wood', '#a9753f', block(0.012, 0.16, 0.008, 0, 0.06, -0.006))
  addFine(frame, 'wood', '#c08a4e', block(0.21, 0.135, 0.008, 0, 0.17, -0.006))
  addSign(name, 0.2, 0.125, standAt(frame, 0, 0.17, 0))
}

const CRATE_WOODS = ['#d9ab6e', '#c99658', '#e2ba80'] as const

export function crateAt({ place, random }: Dressing, frame: Matrix4) {
  place('crate', frame, pickFrom(random, CRATE_WOODS))
}

const crateRow = [-0.88, -0.295, 0.295, 0.88]

function layTiers(dressing: Dressing, frame: Matrix4) {
  const { addSturdy } = dressing
  addSturdy(frame, 'wood', '#a87343', block(COUNTER_WIDTH, STEP_HEIGHT, 0.42, 0, COUNTER_HEIGHT + STEP_HEIGHT / 2, -0.22))
  return [
    ...crateRow.map(x => standAt(frame, x, COUNTER_HEIGHT, 0.22)),
    ...crateRow.map(x => standAt(frame, x, COUNTER_HEIGHT + STEP_HEIGHT, -0.2)),
  ]
}

type StallDresser = (dressing: Dressing, frame: Matrix4) => void

const sellProduce =
  (names: readonly (ProduceName | 'cabbage' | 'lettuce')[], prices: readonly SignName[]): StallDresser =>
  (dressing, frame) => {
    layTiers(dressing, frame).forEach((tier, index) => {
      crateAt(dressing, tier)
      const name = names[index % names.length]
      if (name === 'cabbage') fillWithGreens(dressing, tier, ['#5f9446', '#79ab52', '#4c8040'], 0.95)
      else if (name === 'lettuce') fillWithGreens(dressing, tier, ['#a3cf5a', '#8cc04a', '#b8344e'], 0.92)
      else fillWithProduce(dressing, tier, name)
    })
    prices.forEach((price, index) => tagPrice(dressing, standAt(frame, crateRow[index], COUNTER_HEIGHT + 0.12, 0.42), price))
  }

const sellFish: StallDresser = (dressing, frame) => {
  const { addSturdy, addFine, place, random } = dressing
  addSturdy(frame, 'zinc', '#cfd6d8', [
    block(2.3, 0.05, 0.86, 0, COUNTER_HEIGHT + 0.025, 0),
    block(2.3, 0.1, 0.02, 0, COUNTER_HEIGHT + 0.08, 0.43),
    block(2.3, 0.1, 0.02, 0, COUNTER_HEIGHT + 0.08, -0.43),
    ...[-1.15, 1.15].map(x => block(0.02, 0.1, 0.86, x, COUNTER_HEIGHT + 0.08, 0)),
  ])
  addFine(frame, 'enamel', '#e4f1f6', block(2.26, 0.05, 0.82, 0, COUNTER_HEIGHT + 0.07, 0))
  addFine(
    frame,
    'enamel',
    '#edf7fb',
    Array.from({ length: 190 }, () =>
      new IcosahedronGeometry(randomBetween(random, 0.016, 0.034), 0)
        .rotateY(random() * 3)
        .translate(randomBetween(random, -1.1, 1.1), COUNTER_HEIGHT + 0.097, randomBetween(random, -0.39, 0.39))
    )
  )
  const surface = COUNTER_HEIGHT + 0.12
  const layFish = (x: number, z: number, size: number, color: string, turn: number) =>
    place('sardine', standAt(frame, x, surface + 0.01, z, turn).scale(new Vector3(size, size * 1.1, size)), color)
  for (let row = 0; row < 3; row++) {
    for (let fish = 0; fish < 11; fish++) {
      layFish(-1.0 + fish * 0.066, -0.24 + row * 0.23, 1.05, '#ffffff', Math.PI / 2 + randomBetween(random, -0.12, 0.12))
    }
  }
  for (let fish = 0; fish < 6; fish++) {
    layFish(0.03 + (fish % 2) * 0.03, -0.3 + fish * 0.12, 2.3, pickFrom(random, ['#e9eef0', '#d5dee2']), randomBetween(random, -0.08, 0.08))
  }
  for (let fish = 0; fish < 6; fish++) {
    layFish(0.62, -0.29 + fish * 0.115, 1.9, pickFrom(random, ['#ff8a72', '#f47a66']), randomBetween(random, -0.1, 0.1))
  }
  for (let lemon = 0; lemon < 9; lemon++) {
    const spot = standAt(frame, 0.93 + (lemon % 2) * 0.09, surface + 0.03, -0.3 + lemon * 0.075)
    place('fruit', spot.scale(new Vector3(0.048, 0.036, 0.036)), '#f7d32e')
  }
  for (const x of [-0.27, 0.33, 0.83]) {
    for (let sprig = 0; sprig < 6; sprig++) {
      place('sprig', standAt(frame, x, surface - 0.02, -0.33 + sprig * 0.13, random() * 6).scale(new Vector3(0.5, 0.34, 0.5)), '#3f8a3c')
    }
  }
  tagPrice(dressing, standAt(frame, -0.65, COUNTER_HEIGHT + 0.08, 0.45), 'priceSardine')
  tagPrice(dressing, standAt(frame, 0.1, COUNTER_HEIGHT + 0.08, 0.45), 'priceBass')
  tagPrice(dressing, standAt(frame, 0.95, COUNTER_HEIGHT + 0.08, 0.45), 'priceLemon')
}

export function fillFlowerBucket({ place, random }: Dressing, frame: Matrix4, colors: readonly string[], scale = 1) {
  const sized = (local: Matrix4) => local.scale(new Vector3(scale, scale, scale))
  place('bucket', sized(standAt(frame, 0, 0, 0)), pickFrom(random, ['#c9d0d2', '#a9b9bd', '#d8ddd9']))
  for (let sprig = 0; sprig < 4; sprig++) {
    const angle = sprig * 1.7
    place('sprig', sized(standAt(frame, Math.cos(angle) * 0.05 * scale, 0.26 * scale, Math.sin(angle) * 0.05 * scale, angle)), pickFrom(random, ['#4f8c3a', '#66a347']))
  }
  const total = 17
  for (let bloom = 0; bloom < total; bloom++) {
    const share = (bloom + 0.5) / total
    const reach = Math.sqrt(share) * 0.18 * scale
    const angle = bloom * 2.39996
    const height = (0.6 - share * 0.17 + randomBetween(random, -0.02, 0.02)) * scale
    const size = randomBetween(random, 1, 1.35) * scale
    place('bloom', standAt(frame, Math.cos(angle) * reach, height, Math.sin(angle) * reach, angle).scale(new Vector3(size, size, size)), pickFrom(random, colors))
  }
}

export const BOUQUETS = [
  ['#e2324a', '#f0525f', '#c92240'],
  ['#ffd23f', '#ffbe26', '#fff0a8'],
  ['#fbf4ea', '#fff9f0', '#f7e3dd'],
  ['#f07fb1', '#e85d9b', '#f8b5d0'],
  ['#8a5bc0', '#a57ad4', '#6d45a5'],
  ['#f5792c', '#ff9a45', '#e8611d'],
] as const

const sellFlowers: StallDresser = (dressing, frame) => {
  const { addSturdy } = dressing
  addSturdy(frame, 'wood', '#a87343', block(COUNTER_WIDTH, STEP_HEIGHT, 0.4, 0, COUNTER_HEIGHT + STEP_HEIGHT / 2, -0.23))
  for (let column = 0; column < 6; column++) {
    const x = -1 + column * 0.4
    fillFlowerBucket(dressing, standAt(frame, x, COUNTER_HEIGHT + STEP_HEIGHT, -0.23), BOUQUETS[(column + 3) % 6], 0.92)
    fillFlowerBucket(dressing, standAt(frame, x, COUNTER_HEIGHT, 0.2), BOUQUETS[column], 0.92)
  }
  tagPrice(dressing, standAt(frame, -0.8, COUNTER_HEIGHT, 0.42), 'priceFlower')
  tagPrice(dressing, standAt(frame, 0.8, COUNTER_HEIGHT, 0.42), 'priceFlower')
}

export function potBasil({ place, addSign, addFine, random }: Dressing, frame: Matrix4, index: number, scale = 1) {
  const size = scale * randomBetween(random, 0.92, 1.08)
  place('basilPot', standAt(frame, 0, 0, 0, 0).scale(new Vector3(size, size, size)))
  const flag = standAt(frame, -0.045 * size, 0.42 * size, 0.05 * size)
  addFine(flag, 'iron', '#b9b0a0', rod([-0.055, -0.16 * size, 0], [-0.055, 0.05, 0], 0.0025, 3))
  const verse = VERSE_NAMES[index % VERSE_NAMES.length]
  addSign(verse, 0.12, 0.09, standAt(flag, 0.005, 0.005, 0.001))
  addSign(verse, 0.12, 0.09, standAt(flag, 0.005, 0.005, -0.001, Math.PI))
}

const sellBasil: StallDresser = (dressing, frame) => {
  const { addSturdy } = dressing
  const steps: [number, number][] = [
    [0.3, 0],
    [0.02, STEP_HEIGHT * 0.8],
    [-0.27, STEP_HEIGHT * 1.6],
  ]
  for (const [z, lift] of steps.slice(1)) {
    addSturdy(frame, 'wood', '#a87343', block(COUNTER_WIDTH, lift, 0.3, 0, COUNTER_HEIGHT + lift / 2, z))
  }
  steps.forEach(([z, lift], row) => {
    for (let pot = 0; pot < 9; pot++) {
      potBasil(dressing, standAt(frame, -1.06 + pot * 0.265, COUNTER_HEIGHT + lift, z), pot + row * 3)
    }
  })
  tagPrice(dressing, standAt(frame, 0, COUNTER_HEIGHT - 0.02, 0.47), 'priceBasil')
}

const sellBread: StallDresser = (dressing, frame) => {
  const { place, random, addFine } = dressing
  layTiers(dressing, frame).forEach((tier, index) => {
    if (index % 4 === 3) {
      addFine(tier, 'ceramic', '#f7f3ea', latheProfile([[0.001, 0.02], [0.18, 0.02], [0.2, 0.03], [0.19, 0.034]], 24))
      for (let tart = 0; tart < 14; tart++) {
        const reach = Math.sqrt((tart + 0.4) / 14) * 0.15
        const angle = tart * 2.39996
        place('custardTart', standAt(tier, Math.cos(angle) * reach, 0.026, Math.sin(angle) * reach, angle))
      }
      return
    }
    crateAt(dressing, tier)
    addFine(tier, 'chalk', '#f6efdf', block(0.49, 0.008, 0.33, 0, 0.09, 0))
    for (let loaf = 0; loaf < 12; loaf++) {
      const layer = loaf < 8 ? 0 : 1
      const x = layer === 0 ? -0.16 + (loaf % 3) * 0.16 : -0.1 + (loaf % 2) * 0.2
      const z = layer === 0 ? -0.1 + Math.floor(loaf / 3) * 0.1 : -0.05 + Math.floor((loaf - 8) / 2) * 0.1
      place('loaf', standAt(tier, x, 0.13 + layer * 0.075, z, randomBetween(random, -0.4, 0.4)), pickFrom(random, ['#ffffff', '#f4e0c4', '#e2bf94']))
    }
  })
  tagPrice(dressing, standAt(frame, -0.6, COUNTER_HEIGHT + 0.12, 0.42), 'priceBread')
}

const trades: { sign: SignName; dress: StallDresser }[] = [
  {
    sign: 'frutas',
    dress: sellProduce(['oranges', 'lemons', 'tomatoes', 'peaches', 'apples', 'limes', 'oranges', 'lemons'], ['priceOrange', 'priceLemon', 'priceTomato', 'pricePeach']),
  },
  { sign: 'manjericos', dress: sellBasil },
  { sign: 'peixaria', dress: sellFish },
  { sign: 'flores', dress: sellFlowers },
  {
    sign: 'mercearia',
    dress: sellProduce(['cabbage', 'tomatoes', 'lettuce', 'aubergines', 'lettuce', 'limes', 'cabbage', 'tomatoes'], ['priceGreens', 'priceTomato', 'priceGreens', 'priceLemon']),
  },
  { sign: 'padaria', dress: sellBread },
]

const APRON_COLORS = ['#c98f52', '#2f6b52', '#2f6496', '#d98ea6', '#b98a55', '#a9532f'] as const

export function raiseStall(dressing: Dressing, frame: Matrix4, index: number) {
  const { addSturdy, addSign, addPool, random } = dressing
  const { sign, dress } = trades[index % trades.length]
  const planks = 14
  const plankWidth = COUNTER_WIDTH / planks
  addSturdy(frame, 'wood', '#b27d49', [
    block(COUNTER_WIDTH + 0.04, 0.045, 0.94, 0, COUNTER_HEIGHT - 0.022, 0),
    block(COUNTER_WIDTH - 0.06, 0.03, 0.8, 0, 0.26, -0.02),
  ])
  for (let plank = 0; plank < planks; plank++) {
    const x = (plank + 0.5) * plankWidth - COUNTER_WIDTH / 2
    addSturdy(frame, 'paintedWood', APRON_COLORS[index % APRON_COLORS.length], block(plankWidth - 0.008, 0.68 - (plank % 3) * 0.004, 0.022, x, 0.43, 0.43))
  }
  addSturdy(
    frame,
    'paintedWood',
    APRON_COLORS[index % APRON_COLORS.length],
    [-1, 1].map(side => block(0.022, 0.68, 0.82, side * (COUNTER_WIDTH / 2 - 0.02), 0.43, 0))
  )
  addSturdy(standAt(frame, 0, 0.47, 0.452), 'wood', '#6b4426', block(1.5, 0.4, 0.02))
  addSign(sign, 1.44, 0.36, standAt(frame, 0, 0.47, 0.464))
  dress(dressing, frame)

  const canopy = { width: 2.56, back: -1.15, front: 0.82, backHeight: 2.75, frontHeight: 2.3 }
  stretchCanopy(dressing, frame, { ...canopy, stripes: STRIPES[index % STRIPES.length], stripeCount: 12 })
  raisePosts(dressing, frame, [-1, 1].flatMap(side => [[side * 1.23, 2.73, -1.12], [side * 1.23, 2.3, 0.5]] as [number, number, number][]), '#caa06a')
  addSturdy(frame, 'wood', '#caa06a', [
    rod([-1.27, 2.72, -1.13], [1.27, 2.72, -1.13], 0.02, 6),
    rod([-1.27, 2.285, 0.8], [1.27, 2.285, 0.8], 0.018, 6),
    ...[-1, 1].map(side => rod([side * 1.23, 2.71, -1.13], [side * 1.23, 2.275, 0.8], 0.018, 6)),
  ])
  hangBulb(dressing, standAt(frame, -0.6, 2.0, 0.05), 0.055, 1.35)
  hangBulb(dressing, standAt(frame, 0.6, 2.0, 0.05), 0.055, 1.35)
  addPool(new Vector3(0, 0.035, 0.7).applyMatrix4(frame), 2.2)
  addSturdy(standAt(frame, 0.98, 0, -0.66), 'zinc', '#8d9698', [
    new CylinderGeometry(0.02, 0.09, 0.05, 10).translate(0, COUNTER_HEIGHT + 0.03, 0.34),
    latheProfile([[0.001, COUNTER_HEIGHT + 0.09], [0.1, COUNTER_HEIGHT + 0.09], [0.12, COUNTER_HEIGHT + 0.12]], 14).translate(0, 0, 0.34),
  ])
  for (let empty = 0; empty < 3; empty++) {
    crateAt(dressing, standAt(frame, -0.92, empty * 0.17, -0.28, randomBetween(random, -0.05, 0.05)))
  }
}
