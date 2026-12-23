import { createPhysique } from './physique'
import type { Physique } from './physique'
import type { BagKind, Cloth, HairStyle, HeadwearKind, HeldKind, Look } from './look'
import type { FabricName } from './figureMesh'
import { pickFrom, randomBetween } from '../random'
import type { RandomSource } from '../random'

export type Age = 'child' | 'adult' | 'elder'
export type Trade = 'cook' | 'seller' | 'waiter' | 'fadoSinger' | 'fadoPlayer' | 'fisher' | 'jogger' | 'neighbour'

export interface Person {
  look: Look
  physique: Physique
  age: Age
}

interface PersonRequest {
  age?: Age
  trade?: Trade
  held?: HeldKind
  isFree?: boolean
  isBare?: boolean
}

const SKINS = [
  ['#f1c9ae', '#c9776a'],
  ['#e8b795', '#b9645a'],
  ['#dba47d', '#a95a4c'],
  ['#c98d64', '#96503f'],
  ['#a96d48', '#83443a'],
  ['#85512f', '#6d3730'],
  ['#643b24', '#57302a'],
  ['#4a2b1c', '#4a2725'],
] as const

const HAIR_COLORS = ['#17120f', '#211611', '#35211a', '#4c2e1e', '#6b4226', '#94602f', '#c39a5a', '#8c3b1f', '#1b1a1f']
const DYED_HAIR = ['#d0527e', '#3f7f8c', '#7a56a8']
const GREY_HAIR = ['#d9d6cf', '#bcb8b0', '#f0ede6', '#8f8a84']

const BRIGHTS = ['#d9442f', '#f0a51f', '#1f6fa8', '#2f8f7a', '#e87a5d', '#7c4a8c', '#e9b9a0', '#f2d05e', '#c93a63', '#3b9bb5', '#67913c']
const NEUTRALS = ['#f7f1e3', '#e6d9c2', '#2b3a52', '#24303a', '#8a7b6b', '#cfd6d8', '#5b6b4a', '#a8543a']
const LOWERS = ['#2d3f5e', '#3e5a80', '#23272f', '#c7ab80', '#6b5a48', '#e9dfcb', '#59633f', '#7d8790', '#8b3f2f', '#46536b']
const COATS = ['#c79a5b', '#2c3f57', '#6f2f2a', '#4e6650', '#26282d', '#b8503a', '#8b8f96', '#d7b13f']
const SHOES = ['#4b2e20', '#1d1f23', '#f0ebe0', '#8a4b2a', '#c23b2e', '#2f4f73', '#d9c6a5']
const UMBRELLAS: Cloth[] = [
  { color: '#e2432f' },
  { color: '#f4b41f' },
  { color: '#1f7fa6' },
  { color: '#26415f' },
  { color: '#e9785f', trim: '#fff1dc' },
  { color: '#2f9a83' },
  { color: '#c9366b' },
  { color: '#f6efe0', trim: '#2d6ea3' },
  { color: '#7b4a96' },
  { color: '#ffd23f', trim: '#e2432f' },
]
const FABRICS: readonly FabricName[] = ['plain', 'plain', 'plain', 'hoops', 'pinstripe', 'check', 'dots', 'knit']
const DRESS_FABRICS: readonly FabricName[] = ['plain', 'blossom', 'dots', 'blossom', 'pinstripe', 'plain']

const chance = (random: RandomSource, share: number) => random() < share

function trimFor(random: RandomSource, color: string) {
  const options = ['#f7f1e3', '#fff6e6', '#24303a', '#f0c24a', '#d9442f']
  let trim = pickFrom(random, options)
  while (trim === color) trim = pickFrom(random, options)
  return trim
}

function cloth(random: RandomSource, colors: readonly string[], fabrics: readonly FabricName[]): Cloth {
  const color = pickFrom(random, colors)
  const fabric = pickFrom(random, fabrics)
  return { color, fabric, trim: trimFor(random, color) }
}

function createBuild(random: RandomSource, age: Age, isCurvy: boolean) {
  if (age === 'child') {
    const height = randomBetween(random, 1.06, 1.42)
    return createPhysique({ height, girth: randomBetween(random, 0.92, 1.06), belly: 0.35, headShare: 1.42 - (height - 1.06) * 0.6, isCurvy: false, stoop: 0 })
  }
  const heaviness = random() ** 1.7
  const height = randomBetween(random, 1.6, 1.86) - (isCurvy ? 0.07 : 0) - (age === 'elder' ? 0.07 : 0)
  return createPhysique({
    height,
    girth: 0.93 + heaviness * 0.34,
    belly: heaviness * (age === 'elder' ? 1.5 : 1.1),
    headShare: 1.08,
    isCurvy,
    stoop: age === 'elder' ? randomBetween(random, 0.08, 0.2) : randomBetween(random, 0, 0.04),
  })
}

function pickHair(random: RandomSource, age: Age, isCurvy: boolean, skinIndex: number): HairStyle {
  if (age === 'elder') return isCurvy ? pickFrom(random, ['bun', 'bob', 'curls', 'cropped']) : pickFrom(random, ['receding', 'receding', 'cropped', 'short'])
  if (skinIndex >= 5 && chance(random, 0.7)) return isCurvy ? pickFrom(random, ['afro', 'curls', 'bun', 'shaved', 'long']) : pickFrom(random, ['shaved', 'cropped', 'afro', 'curls'])
  if (age === 'child') return isCurvy ? pickFrom(random, ['pigtails', 'ponytail', 'bob', 'curls']) : pickFrom(random, ['short', 'swept', 'curls', 'cropped'])
  if (isCurvy) return pickFrom(random, ['long', 'long', 'bob', 'bun', 'ponytail', 'curls', 'cropped'])
  return pickFrom(random, ['short', 'swept', 'cropped', 'short', 'curls', 'receding', 'bun', 'shaved'])
}

function pickHeadwear(random: RandomSource, age: Age, isCurvy: boolean): HeadwearKind | undefined {
  if (age === 'child') return chance(random, 0.22) ? pickFrom(random, ['cap', 'sunHat', 'beanie']) : undefined
  if (age === 'elder') {
    if (isCurvy) return chance(random, 0.4) ? 'headscarf' : undefined
    return chance(random, 0.62) ? 'flatCap' : undefined
  }
  if (!chance(random, 0.26)) return undefined
  return isCurvy ? pickFrom(random, ['sunHat', 'strawHat', 'hijab', 'headscarf', 'cap']) : pickFrom(random, ['strawHat', 'cap', 'flatCap', 'beanie', 'turban'])
}

function pickBag(random: RandomSource, age: Age): BagKind | undefined {
  if (age === 'child') return chance(random, 0.3) ? 'backpack' : undefined
  if (age === 'elder') return chance(random, 0.35) ? 'basket' : undefined
  return chance(random, 0.55) ? pickFrom(random, ['tote', 'crossbody', 'backpack', 'tote', 'basket']) : undefined
}

function dress(random: RandomSource, age: Age, isCurvy: boolean, look: Look) {
  const wantsDress = isCurvy && chance(random, age === 'elder' ? 0.6 : 0.48)
  if (wantsDress) {
    const fabric = cloth(random, age === 'elder' ? [...NEUTRALS, '#3a2f3f', '#355a63'] : BRIGHTS, DRESS_FABRICS)
    const isOnePiece = chance(random, 0.65)
    look.top = { ...(isOnePiece ? fabric : cloth(random, NEUTRALS, FABRICS)), sleeves: age === 'elder' ? 'long' : pickFrom(random, ['none', 'short', 'short']), isLoose: false }
    look.lower = { ...fabric, kind: 'skirt', hem: age === 'child' ? 0.52 : pickFrom(random, [0.5, 0.42, 0.24, 0.3]) }
  }
}

function applyTrade(random: RandomSource, trade: Trade, look: Look) {
  if (trade === 'cook') {
    look.top = { color: '#f7f3ea', sleeves: 'short', isLoose: true }
    look.apron = '#2e4a66'
    look.headwear = chance(random, 0.5) ? { kind: 'chefHat', color: '#fbf8f0' } : { kind: 'cap', color: '#c93a2b', trim: '#c93a2b' }
    look.held = 'tongs'
  }
  if (trade === 'seller') {
    look.apron = pickFrom(random, ['#3f7355', '#a8452f', '#d8a63a', '#2f5d7c'])
    if (look.headwear?.kind === 'sunHat') look.headwear = undefined
  }
  if (trade === 'waiter') {
    look.top = { color: '#faf6ec', sleeves: 'long', isLoose: false }
    look.lower = { color: '#1c1d22', kind: 'trousers', hem: 0.09 }
    look.apron = '#26282d'
    look.headwear = undefined
  }
  if (trade === 'fadoSinger') {
    look.top = { color: '#1b1719', sleeves: 'long', isLoose: false }
    look.lower = { color: '#1b1719', kind: 'skirt', hem: 0.12 }
    look.scarf = { color: '#9c2430', trim: '#f0c24a', fabric: 'blossom' }
    look.hair = { style: 'bun', color: '#17120f' }
    look.brows = '#17120f'
    look.headwear = undefined
  }
  if (trade === 'fadoPlayer') {
    look.top = { color: '#f3eee2', sleeves: 'long', isLoose: false }
    look.coat = { color: '#1f2128', hem: 0.78 }
    look.lower = { color: '#1f2128', kind: 'trousers', hem: 0.09 }
    look.headwear = { kind: 'flatCap', color: '#34302f' }
  }
  if (trade === 'fisher') {
    look.coat = { color: pickFrom(random, ['#5c6b4c', '#d9a72c', '#35506b']), hem: 0.74 }
    look.lower = { color: '#4b4f45', kind: 'trousers', hem: 0.09 }
    look.headwear = { kind: pickFrom(random, ['flatCap', 'strawHat', 'beanie']), color: '#5b4a3a', trim: '#c93a2b' }
  }
  if (trade === 'jogger') {
    look.top = { color: pickFrom(random, ['#f2643d', '#27a3a0', '#e8d13c']), sleeves: 'none', isLoose: false }
    look.lower = { color: '#23262d', kind: 'shorts', hem: 0.6 }
    look.shoes = { color: '#f0502e', sole: '#ffffff' }
    look.headwear = undefined
    look.coat = undefined
  }
  if (trade === 'neighbour') {
    look.apron = pickFrom(random, ['#e9dcc4', '#9fb7c4', '#d98f77'])
    look.headwear = undefined
  }
  look.bag = undefined
}

export function dressPerson(random: RandomSource, request: PersonRequest = {}): Person {
  const { age = 'adult', trade, held, isFree = true, isBare = false } = request
  const isCurvy = trade === 'fadoSinger' ? true : trade === 'fadoPlayer' ? false : chance(random, 0.52)
  const skinIndex = Math.min(SKINS.length - 1, Math.floor(random() ** 1.15 * SKINS.length))
  const [skin, lips] = SKINS[skinIndex]
  const hairColor =
    age === 'elder' ? pickFrom(random, GREY_HAIR) : skinIndex >= 5 ? pickFrom(random, HAIR_COLORS.slice(0, 3)) : chance(random, 0.05) ? pickFrom(random, DYED_HAIR) : pickFrom(random, HAIR_COLORS)
  const isWarmDressed = age === 'elder' || chance(random, 0.24)
  const isShorts = age === 'child' ? chance(random, 0.6) : age === 'adult' && chance(random, 0.2)
  const top = cloth(random, chance(random, 0.62) ? BRIGHTS : NEUTRALS, FABRICS)
  const look: Look = {
    skin,
    lips,
    hair: { style: pickHair(random, age, isCurvy, skinIndex), color: hairColor },
    brows: age === 'elder' ? '#8f8a84' : hairColor,
    top: { ...top, sleeves: isWarmDressed || chance(random, 0.3) ? 'long' : 'short', isLoose: chance(random, 0.4) },
    lower: { ...cloth(random, LOWERS, ['plain', 'plain', 'plain', 'pinstripe']), kind: isShorts ? 'shorts' : 'trousers', hem: isShorts ? 0.52 : pickFrom(random, [0.09, 0.09, 0.14, 0.18]) },
    shoes: { color: pickFrom(random, SHOES), sole: chance(random, 0.55) ? '#f2ede2' : '#2a211c' },
    hasGlasses: chance(random, age === 'elder' ? 0.5 : age === 'child' ? 0.08 : 0.2),
    held,
  }
  dress(random, age, isCurvy, look)
  if (age !== 'child' && look.lower.kind !== 'skirt' && isWarmDressed && chance(random, 0.6)) {
    look.coat = { color: pickFrom(random, COATS), hem: pickFrom(random, [0.78, 0.74, 0.56]) }
  }
  if (isWarmDressed && age !== 'child' && chance(random, 0.35)) look.scarf = cloth(random, BRIGHTS, ['plain', 'check', 'hoops'])
  const headwear = pickHeadwear(random, age, isCurvy)
  if (headwear) {
    const color = headwear === 'strawHat' || headwear === 'sunHat' ? pickFrom(random, ['#e8cf96', '#dcb878', '#f3e3bd']) : headwear === 'flatCap' ? pickFrom(random, ['#4a4038', '#6b5d4e', '#2f3a47']) : pickFrom(random, [...BRIGHTS, ...NEUTRALS])
    look.headwear = { kind: headwear, color, trim: headwear === 'flatCap' ? color : pickFrom(random, ['#26303b', '#b8402f', '#f7f1e3']), fabric: headwear === 'headscarf' ? pickFrom(random, ['dots', 'blossom', 'plain']) : 'plain' }
  }
  if (age !== 'child' && !isCurvy && chance(random, 0.42)) look.beard = pickFrom(random, ['full', 'full', 'moustache'])
  if (isFree) {
    const bag = pickBag(random, age)
    if (bag) look.bag = { kind: bag, ...cloth(random, [...COATS, ...BRIGHTS], ['plain']) }
  }
  if (trade) applyTrade(random, trade, look)
  if (!isBare && look.held === undefined) look.umbrella = pickFrom(random, UMBRELLAS)
  return { look, age, physique: createBuild(random, age, isCurvy) }
}
