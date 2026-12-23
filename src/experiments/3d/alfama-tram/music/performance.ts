import { createRandom } from '../random'
import { performBaixo } from './baixoPart'
import { performCello } from './celloPart'
import { guitarraReach, performGuitarra } from './guitarraPart'
import { performViola } from './violaPart'

const PERFORMANCE_SEED = 1755
const ORNAMENT_REACH_SECONDS = 0.5

const players = [performGuitarra, performViola, performBaixo, performCello]

export function performPass(passIndex: number) {
  return players
    .flatMap((perform, playerIndex) => perform(createRandom(PERFORMANCE_SEED + passIndex * players.length + playerIndex)))
    .sort((earlier, later) => earlier.time - later.time)
}

export function notesInReach() {
  const ornamentedNotes = guitarraReach.map(pitch => ({
    instrument: 'guitarra' as const,
    pitch,
    seconds: ORNAMENT_REACH_SECONDS,
  }))
  return [...performPass(0), ...ornamentedNotes]
}
