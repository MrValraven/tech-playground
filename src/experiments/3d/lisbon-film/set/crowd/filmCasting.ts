import { Casting } from '../../../alfama-tram/people/casting'
import type { Actor } from '../../../alfama-tram/people/casting'
import { Figure } from '../../../alfama-tram/people/figure'
import { sketchPerson } from '../../../alfama-tram/people/sketchPerson'
import { dressPerson } from '../../../alfama-tram/people/wardrobe'
import { createRandom } from '../../../alfama-tram/random'
import type { RandomSource } from '../../../alfama-tram/random'
import { leaveRedToTheShawl } from './quietClothes'

type PersonRequest = Parameters<Casting['enlist']>[1]
type Embellish = Parameters<Casting['enlist']>[2]

export class FilmCasting extends Casting {
  private draw: RandomSource = createRandom(0)
  override readonly random: RandomSource = () => this.draw()

  constructor() {
    super(0)
  }

  startTroupe(seed: number) {
    this.draw = createRandom(seed)
  }

  override enlist(rank: number, request?: PersonRequest, embellish?: Embellish): Actor {
    const row = this.claimRow()
    const person = dressPerson(this.random, request)
    leaveRedToTheShawl(person.look)
    const canvas = { solid: this.solid, detail: this.detail }
    sketchPerson(canvas, person.physique, person.look)
    embellish?.(canvas, person)
    const actor = { ...person, figure: new Figure(row, person.physique), rank, seed: this.random() * 100 }
    this.actors.push(actor)
    return actor
  }
}
