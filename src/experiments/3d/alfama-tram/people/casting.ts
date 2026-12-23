import { Figure } from './figure'
import { FigureMesh } from './figureMesh'
import type { FigureCanvas } from './figureMesh'
import type { JointFrames } from './jointFrames'
import type { Beast } from './quadruped'
import { sketchPerson } from './sketchPerson'
import { dressPerson } from './wardrobe'
import type { Person } from './wardrobe'
import { createRandom } from '../random'
import type { RandomSource } from '../random'

export interface Mood {
  frameTime: number
  elapsed: number
  crowd: number
  nightShare: number
  wetness: number
}

export interface Act {
  update: (mood: Mood) => void
  finish?: (frames: JointFrames) => void
}

export interface Actor extends Person {
  figure: Figure
  rank: number
  seed: number
}

type PersonRequest = Parameters<typeof dressPerson>[1]
type Embellish = (canvas: FigureCanvas, person: Person) => void

const GOLDEN_STEP = 0.6180339887

export class Casting {
  readonly silhouette = new FigureMesh()
  readonly solid = new FigureMesh(this.silhouette)
  readonly detail = new FigureMesh()
  readonly actors: Actor[] = []
  readonly beasts: Beast[] = []
  readonly random: RandomSource
  private nextRow = 0
  private rankSeed = 0.37

  constructor(seed: number) {
    this.random = createRandom(seed)
  }

  get rowCount() {
    return this.nextRow
  }

  claimRow() {
    const row = this.nextRow++
    this.solid.startFigure(row)
    this.detail.startFigure(row)
    return row
  }

  nextRank() {
    this.rankSeed = (this.rankSeed + GOLDEN_STEP) % 1
    return 0.02 + this.rankSeed * 0.96
  }

  enlist(rank: number, request?: PersonRequest, embellish?: Embellish): Actor {
    const row = this.claimRow()
    const person = dressPerson(this.random, request)
    const canvas = { solid: this.solid, detail: this.detail }
    sketchPerson(canvas, person.physique, person.look)
    embellish?.(canvas, person)
    const figure = new Figure(row, person.physique)
    figure.hasUmbrella = person.look.umbrella !== undefined
    const actor = { ...person, figure, rank, seed: this.random() * 100 }
    this.actors.push(actor)
    return actor
  }
}

export function shouldAppear({ rank, age }: Actor, mood: Mood, keenness: number) {
  const bedtime = age === 'child' ? 1 - mood.nightShare * 0.72 : 1
  return mood.crowd > 0 && rank < mood.crowd * keenness * bedtime
}

export const isRainy = (mood: Mood) => mood.wetness > 0.4
