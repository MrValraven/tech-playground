import { randomBetween } from '../random'
import type { RandomSource } from '../random'
import { drift } from './performedNote'
import type { PerformedNote } from './performedNote'
import { lastBeat, loudnessAtBeat, secondsAtBeat } from './phrasing'
import { pitchFromName } from './pitches'
import { BEATS_PER_BAR, scoreBars, violaShapes } from './score'
import type { ViolaTouch } from './score'

const ROLL_SECONDS = 0.13
const STRUM_SECONDS = 0.026
const FAREWELL_SECONDS = 3

interface Stroke {
  beat: number
  beats: number
  strings: readonly number[]
  loudness: number
  secondsBetweenStrings: number
}

const everyString = [0, 1, 2, 3, 4]
const upperStrings = [2, 3, 4]

const strokesByTouch: Record<ViolaTouch, readonly Stroke[]> = {
  rolled: [{ beat: 0, beats: 4, strings: everyString, loudness: 0.72, secondsBetweenStrings: ROLL_SECONDS }],
  hushed: [
    { beat: 0, beats: 4, strings: [0], loudness: 0.8, secondsBetweenStrings: 0 },
    { beat: 1, beats: 3, strings: upperStrings, loudness: 0.52, secondsBetweenStrings: ROLL_SECONDS * 0.6 },
  ],
  flowing: [0, 2, 3, 4, 1, 3, 4, 2].map((stringIndex, strokeIndex) => ({
    beat: strokeIndex / 2,
    beats: strokeIndex === 0 ? 4 : Math.min(2, 4 - strokeIndex / 2),
    strings: [stringIndex],
    loudness: [0.92, 0.5, 0.56, 0.66, 0.68, 0.5, 0.56, 0.46][strokeIndex],
    secondsBetweenStrings: 0,
  })),
  walking: [
    { beat: 0, beats: 2, strings: [0], loudness: 0.92, secondsBetweenStrings: 0 },
    { beat: 1, beats: 1, strings: upperStrings, loudness: 0.5, secondsBetweenStrings: STRUM_SECONDS },
    { beat: 1.5, beats: 0.5, strings: [3], loudness: 0.36, secondsBetweenStrings: 0 },
    { beat: 2, beats: 2, strings: [1], loudness: 0.74, secondsBetweenStrings: 0 },
    { beat: 3, beats: 1, strings: upperStrings, loudness: 0.5, secondsBetweenStrings: STRUM_SECONDS },
    { beat: 3.5, beats: 0.5, strings: [4], loudness: 0.38, secondsBetweenStrings: 0 },
  ],
}

export function performViola(random: RandomSource) {
  return scoreBars.flatMap(({ chord, violaTouch }, barIndex) =>
    strokesByTouch[violaTouch].flatMap(stroke => {
      const beat = barIndex * BEATS_PER_BAR + stroke.beat
      const endBeat = beat + stroke.beats
      const start = secondsAtBeat(beat) + drift(random, 0.012)
      const end = secondsAtBeat(endBeat) + (endBeat >= lastBeat ? FAREWELL_SECONDS : 0)
      return stroke.strings.map((stringIndex, order): PerformedNote => {
        const time = Math.max(0, start) + order * stroke.secondsBetweenStrings * randomBetween(random, 0.85, 1.15)
        return {
          instrument: 'viola',
          pitch: pitchFromName(violaShapes[chord][stringIndex]),
          time,
          seconds: end - time,
          loudness: loudnessAtBeat(beat) * stroke.loudness * randomBetween(random, 0.9, 1.1),
          tuningCents: drift(random, 1.2),
          swayCents: 0,
        }
      })
    }),
  )
}
