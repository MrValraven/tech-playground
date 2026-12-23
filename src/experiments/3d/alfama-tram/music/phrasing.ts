import { BARS_PER_PHRASE, BEATS_PER_BAR, BEATS_PER_MINUTE, phrases, scoreBars } from './score'

const STEPS_PER_BEAT = 16
const BREATH_SECONDS = 3.4
const OPENING_HESITATION = 0.1
const MIDPHRASE_PUSH = 0.11
const CLOSING_SHARE = 0.3
const LINGER_BEATS = 1
const PHRASE_ARCH = 0.16

const beatsPerPhrase = BARS_PER_PHRASE * BEATS_PER_BAR
const secondsPerStep = 60 / BEATS_PER_MINUTE / STEPS_PER_BEAT

export const lastBeat = scoreBars.length * BEATS_PER_BAR

function phraseAt(beat: number) {
  const index = Math.min(phrases.length - 1, Math.floor(beat / beatsPerPhrase))
  return { phrase: phrases[index], progress: beat / beatsPerPhrase - index }
}

function stretchAt(beat: number) {
  const { phrase, progress } = phraseAt(beat)
  const opening = OPENING_HESITATION * Math.max(0, 1 - progress * 6)
  const closing = Math.max(0, (progress - 1 + CLOSING_SHARE) / CLOSING_SHARE)
  return 1 + opening - MIDPHRASE_PUSH * Math.sin(Math.PI * progress) + phrase.closingStretch * closing ** 1.6
}

function lingerPerStep(beat: number) {
  const { lingerSeconds = 0 } = scoreBars[Math.floor(beat / BEATS_PER_BAR)]
  const isLingering = beat % BEATS_PER_BAR >= BEATS_PER_BAR - LINGER_BEATS
  return isLingering ? lingerSeconds / (LINGER_BEATS * STEPS_PER_BEAT) : 0
}

const stepTimes = [0]
for (let step = 0; step < lastBeat * STEPS_PER_BEAT; step += 1) {
  const beat = step / STEPS_PER_BEAT
  stepTimes.push(stepTimes[step] + secondsPerStep * stretchAt(beat) + lingerPerStep(beat))
}

export const passSeconds = stepTimes[stepTimes.length - 1] + BREATH_SECONDS

export function secondsAtBeat(beat: number) {
  if (beat >= lastBeat) return stepTimes[stepTimes.length - 1] + (beat - lastBeat) * STEPS_PER_BEAT * secondsPerStep
  const step = beat * STEPS_PER_BEAT
  const before = stepTimes[Math.floor(step)]
  return before + (stepTimes[Math.ceil(step)] - before) * (step % 1)
}

export function loudnessAtBeat(beat: number) {
  const { phrase, progress } = phraseAt(beat)
  const written = phrase.openingLoudness + (phrase.closingLoudness - phrase.openingLoudness) * progress
  return written * (1 - PHRASE_ARCH / 2 + PHRASE_ARCH * Math.sin(Math.PI * progress))
}
