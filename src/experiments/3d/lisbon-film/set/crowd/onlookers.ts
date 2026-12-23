import type { Act, Casting } from '../../../alfama-tram/people/casting'
import { POSE } from '../../../alfama-tram/people/figure'
import { clap, listen, lookTowards, rest } from '../../../alfama-tram/people/gestures'

interface Onlooker {
  x: number
  z: number
  isClapping: boolean
  age: 'adult' | 'elder' | 'child'
  watches?: { x: number; z: number }
}

const SQUARE_STAIRS = { x: -16, z: 17 }

const onlookers: Onlooker[] = [
  { x: -5.9, z: 18.0, isClapping: false, age: 'elder' },
  { x: -6.2, z: 18.9, isClapping: true, age: 'adult' },
  { x: -7.05, z: 18.7, isClapping: false, age: 'adult', watches: { x: -6.2, z: 18.9 } },
  { x: 2.7, z: 18.4, isClapping: true, age: 'elder' },
  { x: 2.5, z: 21.2, isClapping: false, age: 'child' },
  { x: 2.62, z: 20.1, isClapping: true, age: 'adult' },
  { x: -13.85, z: 20.6, isClapping: false, age: 'adult', watches: SQUARE_STAIRS },
]

export function watchTheDance(casting: Casting, floor: { x: number; y: number; z: number }): Act[] {
  return onlookers.map(({ x, z, isClapping, age, watches = floor }) => {
    const actor = casting.enlist(0.1, { age, isBare: isClapping })
    actor.figure.placeAt(x, floor.y, z, Math.atan2(watches.x - x, watches.z - z))
    return {
      update({ elapsed, crowd }) {
        const { figure, seed } = actor
        figure.isWanted = crowd > 0
        rest(figure, elapsed, seed)
        lookTowards(figure, watches.x, watches.z)
        if (isClapping) clap(figure, elapsed, seed)
        else listen(figure, elapsed, seed)
        figure.aim[POSE.sway] += Math.sin(elapsed * Math.PI + seed) * 0.04
      },
    }
  })
}
