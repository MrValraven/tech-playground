import type { Vector3 } from 'three'
import type { FlowerModel } from '../engine/flowerModel'
import type { Random } from '../engine/random'
import { buildPaper } from './paper'
import { buildPeg } from './peg'
import { buildRibbon } from './ribbon'
import { buildStems } from './stems'

export interface StemHead {
  point: Vector3
  direction: Vector3
  thickness: number
  radius?: number
}

export interface WrappedBouquet {
  model: FlowerModel
  cardPerch: Vector3
}

export function wrapBouquet(random: Random, heads: StemHead[]): WrappedBouquet {
  const stems = buildStems(random, heads)
  const { parts: paper, cardPerch } = buildPaper(random, heads)
  const model = {
    petals: [],
    solids: [...stems, ...paper, ...buildRibbon(random), ...buildPeg(cardPerch)],
    dew: [],
    touchRadius: 0,
    touchHeight: 0,
  }
  return { model, cardPerch }
}

export function buildWrapping(random: Random, heads: StemHead[]): FlowerModel {
  return wrapBouquet(random, heads).model
}
