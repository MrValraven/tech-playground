import type { FloorKind, HouseDesign, RoofKind, TileFinish } from './facade'
import { createRandom, pickFrom, randomBetween } from './random'
import type { RandomSource } from './random'

export const BOTTLE_GREEN = '#24563f'
export const CHALK = '#f3efe4'
export const OXBLOOD = '#7c2a24'
export const RIVER_BLUE = '#2f5f86'
const TEAL = '#1f6a72'
const CHESTNUT = '#6b4126'

interface Plaster {
  wall: string
  side: string
  trims: readonly string[]
}

const PLASTERS: readonly Plaster[] = [
  { wall: '#e9a93f', side: '#edd9b4', trims: [BOTTLE_GREEN, OXBLOOD] },
  { wall: '#dd8a7c', side: '#f0ded0', trims: [CHALK, BOTTLE_GREEN] },
  { wall: '#f6f1e6', side: '#f3ebdc', trims: [BOTTLE_GREEN, RIVER_BLUE, OXBLOOD] },
  { wall: '#c96f55', side: '#ecd3bf', trims: [CHALK, BOTTLE_GREEN] },
  { wall: '#9fbccb', side: '#dfe6e4', trims: [CHALK, RIVER_BLUE] },
  { wall: '#f3d9b0', side: '#f1e2c8', trims: [BOTTLE_GREEN, CHESTNUT] },
  { wall: '#eec26a', side: '#f0e0bd', trims: [BOTTLE_GREEN, TEAL] },
  { wall: '#f7f2e8', side: '#f5eee1', trims: [RIVER_BLUE, BOTTLE_GREEN, TEAL] },
  { wall: '#e8b099', side: '#f2e0d2', trims: [OXBLOOD, CHALK] },
  { wall: '#b7c8a4', side: '#e9ead8', trims: [CHALK, BOTTLE_GREEN] },
  { wall: '#b9563f', side: '#ead0bd', trims: [CHALK, CHESTNUT] },
  { wall: '#e6cf9f', side: '#efe3c8', trims: [TEAL, OXBLOOD] },
  { wall: '#f4dcd2', side: '#f4e9de', trims: [BOTTLE_GREEN, RIVER_BLUE] },
]

const TILES: readonly TileFinish[] = [
  'cobaltRosette',
  'greenLozenge',
  'diamondPoint',
  'linkedRings',
  'crimsonLeaf',
  'honeyStar',
  'seaWave',
  'inkGarland',
]
const TILE_TRIMS: Record<TileFinish, string> = {
  cobaltRosette: BOTTLE_GREEN,
  greenLozenge: BOTTLE_GREEN,
  diamondPoint: BOTTLE_GREEN,
  linkedRings: RIVER_BLUE,
  crimsonLeaf: OXBLOOD,
  honeyStar: CHESTNUT,
  seaWave: TEAL,
  inkGarland: RIVER_BLUE,
}
const FLOOR_KINDS: readonly FloorKind[] = ['windows', 'windows', 'shutters', 'balconies', 'balconies', 'longBalcony']

export interface PlotNeeds {
  width: number
  depth: number
  floors: number
  tileShare?: number
  isDistant?: boolean
  rearDoorLevel?: number
  roofs?: readonly RoofKind[]
}

function pickUnused<Item>(random: RandomSource, items: readonly Item[], recent: Item[], memory: number) {
  const fresh = items.filter(item => !recent.includes(item))
  const choice = pickFrom(random, fresh)
  recent.push(choice)
  if (recent.length > memory) recent.shift()
  return choice
}

export function createHouseDesigner(seed: number) {
  const random = createRandom(seed)
  const recentPlasters: Plaster[] = []
  const recentTiles: TileFinish[] = []

  return ({ width, depth, floors, tileShare = 0.34, isDistant, rearDoorLevel, roofs = ['gable', 'gable', 'hip', 'terrace'] }: PlotNeeds): HouseDesign => {
    const bays = Math.max(1, Math.min(4, Math.floor((width - 0.5) / (random() > 0.35 ? 1.8 : 2.2))))
    const plaster = pickUnused(random, PLASTERS, recentPlasters, 5)
    const tiles = random() < tileShare ? pickUnused(random, TILES, recentTiles, 4) : undefined
    const roof = pickFrom(random, roofs)
    const isPitched = roof !== 'terrace'
    const storeys = Array.from({ length: floors }, (): FloorKind => {
      const kind = pickFrom(random, FLOOR_KINDS)
      return bays === 1 && kind === 'longBalcony' ? 'balconies' : kind
    })
    return {
      width,
      depth,
      bays,
      doorBay: Math.floor(random() * bays),
      floors: storeys,
      tiles,
      wall: tiles ? '#f4efe2' : plaster.wall,
      side: plaster.side,
      trim: tiles ? TILE_TRIMS[tiles] : pickFrom(random, plaster.trims),
      roof,
      hasDormer: roof === 'gable' && width > 3.9 && depth > 4.2 && random() < 0.4,
      chimneyShare: isPitched && random() < 0.6 ? randomBetween(random, 0.2, 0.36) * (random() > 0.5 ? 1 : -1) : undefined,
      hasLaundry: random() < 0.45,
      hasLantern: random() < 0.28,
      openWindow: random() < 0.45 ? Math.floor(random() * 12) : undefined,
      rearDoorLevel,
      isDistant,
    }
  }
}

export function fillRow(random: RandomSource, from: number, to: number, narrowest = 3.3, widest = 6.1) {
  const widths: number[] = []
  let filled = 0
  while (filled < to - from - narrowest * 0.6) {
    const width = randomBetween(random, narrowest, widest)
    widths.push(width)
    filled += width
  }
  const fit = (to - from) / filled
  let edge = from
  return widths.map(width => {
    const center = edge + (width * fit) / 2
    edge += width * fit
    return { center, width: width * fit }
  })
}
