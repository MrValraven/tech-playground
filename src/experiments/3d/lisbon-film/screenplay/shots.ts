import { cardShots } from '../scenes/cards'
import { chaseShots } from '../scenes/chase'
import { climaxShots } from '../scenes/climax'
import { dawnShots, newDawnShots } from '../scenes/dawn'
import { festaShots } from '../scenes/festa'
import { hushShots } from '../scenes/hush'
import { morningShots } from '../scenes/morning'
import type { Shot } from './shot'

export const shots: readonly Shot[] = [
  ...dawnShots,
  ...morningShots,
  ...chaseShots,
  ...climaxShots,
  ...hushShots,
  ...festaShots,
  ...newDawnShots,
  ...cardShots,
]

shots.forEach((shot, index) => {
  const previous = shots[index - 1]
  if (previous && Math.abs(previous.to - shot.from) > 0.001) {
    throw new Error(`The Red Shawl: ${shot.name} starts at ${shot.from.toFixed(2)} s but ${previous.name} ends at ${previous.to.toFixed(2)} s.`)
  }
})

export const shotAt = (time: number) => shots.find(({ to }) => time < to) ?? shots[shots.length - 1]
