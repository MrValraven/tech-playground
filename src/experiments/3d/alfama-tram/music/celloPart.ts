import type { RandomSource } from '../random'
import { readPart } from './notation'
import type { WrittenNote } from './notation'
import { drift } from './performedNote'
import type { PerformedNote } from './performedNote'
import { lastBeat, loudnessAtBeat, secondsAtBeat } from './phrasing'
import { BARS_PER_PHRASE, BEATS_PER_BAR } from './score'

const VIBRATO_CENTS = 16
const BOW_LEAD_SECONDS = 0.12
const FAREWELL_SECONDS = 2
const WIDEST_SLIDE = 7

const beatsPerPhrase = BARS_PER_PHRASE * BEATS_PER_BAR
const line = readPart('cello')

function slideOrigin(note: WrittenNote, previous: WrittenNote | undefined) {
  if (!previous || previous.beat + previous.beats !== note.beat || note.beat % beatsPerPhrase === 0) return undefined
  const [origin] = previous.pitches
  const isWithinReach = Math.abs(origin - note.pitches[0]) <= WIDEST_SLIDE
  return isWithinReach && origin !== note.pitches[0] ? origin : undefined
}

export function performCello(random: RandomSource) {
  return line.map((note, noteIndex): PerformedNote => {
    const start = secondsAtBeat(note.beat)
    const endBeat = note.beat + note.beats
    const slideFromPitch = slideOrigin(note, line[noteIndex - 1])
    const time = slideFromPitch === undefined ? start - BOW_LEAD_SECONDS : start
    return {
      instrument: 'cello',
      pitch: note.pitches[0],
      time,
      seconds: secondsAtBeat(endBeat) + (endBeat >= lastBeat ? FAREWELL_SECONDS : 0) - time,
      loudness: loudnessAtBeat(note.beat + note.beats / 2),
      tuningCents: drift(random, 2),
      swayCents: VIBRATO_CENTS,
      slideFromPitch,
    }
  })
}
