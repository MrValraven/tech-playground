import { Matrix4 } from 'three'
import type { PlacedFlower } from '../engine/assembly'
import type { FlowerBuilder, FlowerModel } from '../engine/flowerModel'
import { createRandom } from '../engine/random'
import { buildAnemone } from '../flowers/anemone'
import { buildEucalyptus } from '../flowers/eucalyptus'
import { buildPeony } from '../flowers/peony'
import { BURGUNDY_RANUNCULUS, buildRanunculus, CREAM_RANUNCULUS } from '../flowers/ranunculus'
import { buildRose } from '../flowers/rose'
import { buildRoseLeaves } from '../flowers/roseLeaves'
import { BLUSH_SWEET_PEA, buildSweetPea, LILAC_SWEET_PEA } from '../flowers/sweetPea'
import { buildTulip, BUTTER_TULIP, PINK_TULIP } from '../flowers/tulip'
import { buildTulipLeaves } from '../flowers/tulipLeaves'
import { buildWaxflower } from '../flowers/waxflower'
import { buildCard } from '../wrapping/card'
import { hangCard } from '../wrapping/peg'
import { wrapBouquet } from '../wrapping/wrapping'
import { bloomBody, cupSamples, foliageSamples, steerClear, stripHiddenLeaves } from './clearance'
import { headFacing, headMatrix, headPoint } from './placement'
import type { HeadPosition } from './placement'
import { PROPORTIONS } from './proportions'
import { spaceHeads } from './spacing'

interface FlowerKind {
  name: string
  build: FlowerBuilder
  stemThickness: number
  budOpenness?: number
  uprightness?: number
}

const KINDS = {
  rose: { name: 'rose', build: (random) => buildRose(random), stemThickness: 0.03 },
  peony: { name: 'peony', build: (random) => buildPeony(random), stemThickness: 0.034, budOpenness: 0.25 },
  cream: { name: 'cream', build: (random) => buildRanunculus(random, CREAM_RANUNCULUS), stemThickness: 0.024, budOpenness: 0.27 },
  burgundy: { name: 'burgundy', build: (random) => buildRanunculus(random, BURGUNDY_RANUNCULUS), stemThickness: 0.024, budOpenness: 0.24 },
  anemone: { name: 'anemone', build: (random) => buildAnemone(random), stemThickness: 0.024 },
  pinkTulip: { name: 'pinkTulip', build: (random) => buildTulip(random, PINK_TULIP), stemThickness: 0.032, uprightness: 0.5 },
  butterTulip: { name: 'butterTulip', build: (random) => buildTulip(random, BUTTER_TULIP), stemThickness: 0.032, uprightness: 0.5 },
  tulipLeaves: { name: 'tulipLeaves', build: (random) => buildTulipLeaves(random), stemThickness: 0.02, uprightness: 0.3 },
  lilac: { name: 'sweetPea', build: (random) => buildSweetPea(random, LILAC_SWEET_PEA), stemThickness: 0.016 },
  blush: { name: 'sweetPea', build: (random) => buildSweetPea(random, BLUSH_SWEET_PEA), stemThickness: 0.016 },
  waxflower: { name: 'waxflower', build: (random) => buildWaxflower(random), stemThickness: 0.014 },
  eucalyptus: { name: 'eucalyptus', build: (random) => buildEucalyptus(random), stemThickness: 0.016 },
  leaves: { name: 'leaves', build: (random) => buildRoseLeaves(random), stemThickness: 0.014 },
} satisfies Record<string, FlowerKind>

type KindName = keyof typeof KINDS

const DOME_KINDS: readonly KindName[] = ['rose', 'peony', 'cream', 'burgundy', 'anemone']
const TALL_KINDS: readonly KindName[] = ['pinkTulip', 'butterTulip']
export const BLOOM_KINDS: readonly KindName[] = [...DOME_KINDS, ...TALL_KINDS]
const LEAFY_KINDS: readonly KindName[] = ['leaves', 'eucalyptus', 'tulipLeaves']

type Placement = readonly [kind: KindName, polar: number, around: number, lift: number, scale: number]

const PLACEMENTS: readonly Placement[] = [
  ['peony', 48, -24, 0.08, 0.94],
  ['peony', 40, 140, 0.1, 0.95],
  ['peony', 66, -128, 0.02, 0.9],
  ['rose', 56, 26, 0.06, 0.88],
  ['rose', 24, 24, 0.2, 0.84],
  ['rose', 72, 84, 0.02, 0.84],
  ['rose', 64, 188, 0.04, 0.86],
  ['rose', 72, -76, 0.02, 0.82],
  ['cream', 86, -6, 0.04, 0.92],
  ['cream', 34, -78, 0.12, 0.9],
  ['cream', 62, 122, 0.06, 0.92],
  ['burgundy', 31, -8, 0.14, 0.82],
  ['burgundy', 80, 54, 0.04, 0.9],
  ['burgundy', 50, 220, 0.1, 0.9],
  ['anemone', 38, 70, 0.14, 0.86],
  ['anemone', 82, -44, 0.05, 0.86],
  ['anemone', 42, 178, 0.12, 0.84],
  ['anemone', 76, 152, 0.04, 0.84],
  ['lilac', 58, 1, -0.2, 0.92],
  ['lilac', 50, -56, -0.12, 0.95],
  ['lilac', 58, 104, -0.12, 0.95],
  ['lilac', 30, 230, -0.05, 0.95],
  ['blush', 22, -110, 0, 0.92],
  ['blush', 62, 58, -0.16, 0.9],
  ['blush', 56, 165, -0.1, 1],
  ['waxflower', 72, -14, -0.08, 0.8],
  ['waxflower', 26, 56, 0.08, 0.9],
  ['waxflower', 60, -100, 0, 0.9],
  ['waxflower', 16, 190, 0.08, 0.9],
  ['waxflower', 66, 140, 0, 0.95],
  ['waxflower', 76, 28, -0.06, 0.8],
  ['eucalyptus', 62, -62, -0.5, 0.95],
  ['eucalyptus', 68, 70, -0.42, 0.95],
  ['eucalyptus', 44, -140, -0.12, 1],
  ['eucalyptus', 32, 100, -0.1, 0.9],
  ['eucalyptus', 76, 126, -0.35, 1],
  ['eucalyptus', 74, 206, -0.35, 1],
  ['eucalyptus', 24, -46, -0.05, 0.85],
  ['eucalyptus', 78, -152, -0.35, 1],
  ['leaves', 90, -24, -0.16, 0.9],
  ['leaves', 90, 52, -0.2, 0.9],
  ['leaves', 84, 74, -0.3, 1],
  ['leaves', 86, 110, -0.2, 1],
  ['leaves', 88, 172, -0.2, 1],
  ['leaves', 84, -98, -0.3, 1],
  ['leaves', 88, 220, -0.2, 1],
  ['leaves', 66, 6, -0.8, 1],
  ['leaves', 74, 40, -0.8, 1],
  ['leaves', 72, -36, -0.8, 1],
  ['leaves', 40, 16, -0.8, 1],
  ['leaves', 30, 110, -0.8, 1],
  ['leaves', 34, -48, -0.8, 1],
  ['leaves', 60, 90, -0.8, 1],
  ['leaves', 60, -96, -0.8, 1],
  ['leaves', 52, 160, -0.8, 1],
  ['leaves', 54, 205, -0.8, 1],
  ['pinkTulip', 46, 5, 0.3, 0.92],
  ['butterTulip', 40, -52, 0.36, 0.88],
  ['pinkTulip', 44, 62, 0.36, 0.9],
  ['pinkTulip', 50, -104, 0.26, 0.9],
  ['butterTulip', 46, 102, 0.3, 0.9],
  ['pinkTulip', 46, 164, 0.32, 0.92],
  ['butterTulip', 48, 212, 0.3, 0.9],
  ['tulipLeaves', 50, -76, -0.3, 1],
  ['tulipLeaves', 52, 138, -0.3, 1],
  ['tulipLeaves', 52, 236, -0.3, 1],
]

function headFor([kindName, polar, around, lift, scale]: Placement, index: number): HeadPosition {
  const kind: FlowerKind = KINDS[kindName]
  return { polar, around, lift, scale, spin: index * 137.5, uprightness: kind.uprightness ?? 0 }
}

function spaceLayer(kinds: readonly KindName[], heads: HeadPosition[], models: FlowerModel[]) {
  const indices = PLACEMENTS.flatMap(([kindName], index) => (kinds.includes(kindName) ? [index] : []))
  const spaced = spaceHeads(
    indices.map((index) => ({
      head: heads[index],
      angularRadius: (models[index].touchRadius * heads[index].scale) / (PROPORTIONS.domeRadius + heads[index].lift),
    })),
  )
  indices.forEach((index, order) => {
    heads[index] = spaced[order]
  })
  return indices
}

const HERO_INDEX = 0
const TALL_EXTRA_LIFTS = [0, 0.07, 0.14, 0.21]
const FULLNESS_BY_INDEX: Record<number, number> = { 4: 0.8, 5: 0.86, 7: 0.76, 2: 0.88, 10: 0.84, 13: 0.86 }

function budOpennessOf(kind: FlowerKind) {
  return kind.budOpenness ?? 0
}

function openingDelay(head: HeadPosition, index: number) {
  if (index === HERO_INDEX) return 0
  const isInFront = Math.cos((head.around * Math.PI) / 180) > 0
  return 0.5 + (head.polar / 90) * 1.3 + (index % 7) * 0.24 + (isInFront ? 0 : 0.3)
}

export function arrangeBouquet(): PlacedFlower[] {
  const models = PLACEMENTS.map(([kindName], index) => KINDS[kindName].build(createRandom(index * 17 + 5)))
  const heads = PLACEMENTS.map(headFor)
  const bodies = spaceLayer(DOME_KINDS, heads, models).map((index) => bloomBody(models[index], headMatrix(heads[index])))
  spaceLayer(TALL_KINDS, heads, models).forEach((index) => {
    heads[index] = steerClear(heads[index], cupSamples(models[index]), bodies, TALL_EXTRA_LIFTS)
    bodies.push(bloomBody(models[index], headMatrix(heads[index])))
  })
  PLACEMENTS.forEach(([kindName], index) => {
    if (BLOOM_KINDS.includes(kindName)) return
    heads[index] = steerClear(heads[index], foliageSamples(models[index]), bodies)
    if (!LEAFY_KINDS.includes(kindName)) return
    models[index] = stripHiddenLeaves(models[index], headMatrix(heads[index]), bodies)
  })
  const flowers = PLACEMENTS.map(([kindName], index) => ({
    name: KINDS[kindName].name,
    model: models[index],
    matrix: headMatrix(heads[index]),
    opensAfter: openingDelay(heads[index], index),
    budOpenness: budOpennessOf(KINDS[kindName]),
    fullness: FULLNESS_BY_INDEX[index] ?? 1,
    seed: index + 1,
    isLoose: false,
  }))
  const stemHeads = heads.map((head, index) => ({
    point: headPoint(head),
    direction: headFacing(head),
    thickness: KINDS[PLACEMENTS[index][0]].stemThickness,
    radius: DOME_KINDS.includes(PLACEMENTS[index][0]) ? models[index].touchRadius * heads[index].scale : undefined,
  }))
  const still = { opensAfter: 0, budOpenness: 1, fullness: 1, seed: 1, isLoose: false }
  const wrapped = wrapBouquet(createRandom(7), stemHeads)
  return [
    ...flowers,
    { ...still, name: 'wrapping', model: wrapped.model, matrix: new Matrix4() },
    { ...still, name: 'card', model: buildCard(), matrix: hangCard(wrapped.cardPerch) },
  ]
}
