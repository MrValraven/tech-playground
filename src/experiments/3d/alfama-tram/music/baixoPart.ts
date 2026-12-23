import { randomBetween } from '../random'
import type { RandomSource } from '../random'
import { readPart } from './notation'
import { drift } from './performedNote'
import type { PerformedNote } from './performedNote'
import { loudnessAtBeat, secondsAtBeat } from './phrasing'
import { BEATS_PER_BAR } from './score'

const PASSING_NOTE_SHARE = 0.78

const bassLine = readPart('baixo')

export function performBaixo(random: RandomSource) {
  return bassLine.map(({ beat, beats, pitches: [pitch] }): PerformedNote => {
    const start = secondsAtBeat(beat)
    const weight = beat % BEATS_PER_BAR === 0 ? 1 : PASSING_NOTE_SHARE
    return {
      instrument: 'baixo',
      pitch,
      time: start + 0.012 + drift(random, 0.01),
      seconds: secondsAtBeat(beat + beats) - start,
      loudness: Math.min(1, loudnessAtBeat(beat) * weight * randomBetween(random, 0.94, 1.06)),
      tuningCents: drift(random, 1),
      swayCents: 0,
    }
  })
}
