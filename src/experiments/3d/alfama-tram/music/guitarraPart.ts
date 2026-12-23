import { randomBetween } from '../random'
import type { RandomSource } from '../random'
import { readPart } from './notation'
import type { WrittenNote } from './notation'
import { drift } from './performedNote'
import type { PerformedNote } from './performedNote'
import { lastBeat, loudnessAtBeat, secondsAtBeat } from './phrasing'
import { naturalStepAbove } from './pitches'

const CENTRE_PITCH = 73
const RINGING_SECONDS = 0.16
const FAREWELL_SECONDS = 3
const SECOND_VOICE_DELAY = 0.045
const ORNAMENT_SECONDS = 0.085
const SLOWEST_STROKES_PER_SECOND = 6.5
const FASTEST_STROKES_PER_SECOND = 11.5
const TREMOLO_SHARE = 0.86
const EXTRA_SIGH_CHANCE = 0.22

const melody = readPart('guitarra')

interface Placement {
  time: number
  seconds: number
  loudness: number
  random: RandomSource
}

function singerDelay(note: WrittenNote, random: RandomSource) {
  if (note.ornament === 'plain') return randomBetween(random, 0, 0.03)
  return randomBetween(random, 0.04, 0.1)
}

function place(note: WrittenNote, random: RandomSource): Placement {
  const isFarewell = note.beat + note.beats >= lastBeat
  const time = secondsAtBeat(note.beat) + singerDelay(note, random)
  const ending = secondsAtBeat(note.beat + note.beats) + (isFarewell ? FAREWELL_SECONDS : 0)
  const weight = note.ornament === 'plain' ? 0.8 : 1.1
  const contour = 1 + (note.pitches[0] - CENTRE_PITCH) * 0.015
  return {
    time,
    seconds: ending - time,
    loudness: Math.min(1, loudnessAtBeat(note.beat) * weight * contour * randomBetween(random, 0.92, 1.08)),
    random,
  }
}

function pluck(pitch: number, placement: Placement, swayCents = 0): PerformedNote {
  return {
    instrument: 'guitarra',
    pitch,
    time: placement.time,
    seconds: placement.seconds + RINGING_SECONDS,
    loudness: placement.loudness,
    tuningCents: drift(placement.random, 1.5),
    swayCents,
  }
}

function tremolo(pitch: number, placement: Placement) {
  const { time, seconds, loudness, random } = placement
  const strokes: PerformedNote[] = []
  let elapsed = 0
  while (elapsed < seconds * TREMOLO_SHARE) {
    const progress = elapsed / (seconds * TREMOLO_SHARE)
    const strokesPerSecond =
      SLOWEST_STROKES_PER_SECOND + (FASTEST_STROKES_PER_SECOND - SLOWEST_STROKES_PER_SECOND) * Math.sin(Math.PI * progress)
    const strokeSeconds = 1 / strokesPerSecond
    const swell = strokes.length === 0 ? 0.95 : 0.42 + 0.42 * Math.sin(Math.PI * progress ** 0.75)
    strokes.push(
      pluck(pitch, {
        time: time + elapsed + drift(random, 0.007),
        seconds: strokeSeconds,
        loudness: loudness * swell * randomBetween(random, 0.86, 1.08),
        random,
      }),
    )
    elapsed += strokeSeconds
  }
  strokes.push(pluck(pitch, { ...placement, time: time + elapsed, seconds: seconds - elapsed, loudness: loudness * 0.5 }, 18))
  return strokes
}

function ornamented(pitches: readonly number[], placement: Placement, swayCents: number) {
  const { time, seconds, loudness, random } = placement
  const quickNotes = pitches.slice(0, -1).map((pitch, index) =>
    pluck(pitch, {
      time: time + index * ORNAMENT_SECONDS + drift(random, 0.008),
      seconds: ORNAMENT_SECONDS - RINGING_SECONDS / 2,
      loudness: loudness * 0.72,
      random,
    }),
  )
  const delay = quickNotes.length * ORNAMENT_SECONDS
  const held = pluck(pitches[pitches.length - 1], { ...placement, time: time + delay, seconds: seconds - delay }, swayCents)
  return [...quickNotes, held]
}

function performVoice(pitch: number, note: WrittenNote, placement: Placement): PerformedNote[] {
  const { random } = placement
  const above = naturalStepAbove(pitch)
  if (note.ornament === 'tremolo') return tremolo(pitch, placement)
  if (note.ornament === 'mordent') return ornamented([pitch, above, pitch], placement, randomBetween(random, 16, 24))
  if (note.ornament === 'grace') return ornamented([above, pitch], placement, randomBetween(random, 16, 24))
  if (note.ornament === 'plain') return [pluck(pitch, placement)]
  const swayCents = randomBetween(random, 22, 34)
  return random() < EXTRA_SIGH_CHANCE
    ? ornamented([above, pitch], placement, swayCents)
    : [pluck(pitch, placement, swayCents)]
}

export const guitarraReach = melody.flatMap(({ pitches, ornament }) =>
  pitches.flatMap(pitch => {
    const isDecorated = ornament !== 'plain' && ornament !== 'tremolo'
    return isDecorated ? [pitch, naturalStepAbove(pitch)] : [pitch]
  }),
)

export function performGuitarra(random: RandomSource) {
  return melody.flatMap(note => {
    const placement = place(note, random)
    return note.pitches.flatMap((pitch, voiceIndex) =>
      performVoice(pitch, note, {
        ...placement,
        time: placement.time + voiceIndex * SECOND_VOICE_DELAY,
        loudness: placement.loudness * (voiceIndex === 0 ? 1 : 0.7),
      }),
    )
  })
}
