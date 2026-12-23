import { randomBetween } from '../../alfama-tram/random'
import type { RandomSource } from '../../alfama-tram/random'
import { TUNING_INTERVAL, createFilter, noiseFrom, silence } from './signal'
import type { Samples, SoundRequest } from './signal'

interface Syllable {
  startSeconds: number
  seconds: number
  level: number
  pitch: number
  formants: readonly [number, number, number]
}

const VOICE_RATE_SHARE = 2
const TALKER_COUNT = 13
const OPENING_PATIENCE = 0.028
const VOWEL_PATIENCE = 0.05
const OPEN_VOWEL = [740, 1220, 2500] as const

const vowels: readonly Syllable['formants'][] = [
  OPEN_VOWEL,
  [480, 1720, 2450],
  [310, 2050, 2800],
  [500, 930, 2400],
  [340, 780, 2250],
  [560, 1400, 2400],
]

function talk(seconds: number, pitch: number, random: RandomSource): Syllable[] {
  const syllables: Syllable[] = []
  let time = randomBetween(random, 0, 1.6)
  while (time < seconds) {
    const syllableCount = 4 + Math.floor(random() * 7)
    for (let position = 0; position < syllableCount; position += 1) {
      const syllableSeconds = randomBetween(random, 0.13, 0.25) * (position === syllableCount - 1 ? 1.5 : 1)
      syllables.push({
        startSeconds: time,
        seconds: syllableSeconds,
        level: randomBetween(random, 0.45, 1),
        pitch: pitch * (1.12 - (0.24 * position) / syllableCount) * randomBetween(random, 0.94, 1.08),
        formants: vowels[Math.floor(random() * vowels.length)],
      })
      time += syllableSeconds
    }
    time += randomBetween(random, 0.5, 2.1)
  }
  return syllables
}

function laugh(pitch: number, random: RandomSource): Syllable[] {
  const syllableCount = 4 + Math.floor(random() * 3)
  return Array.from({ length: syllableCount }, (_, position) => ({
    startSeconds: position * randomBetween(random, 0.185, 0.205),
    seconds: 0.12,
    level: Math.sin((Math.PI * (position + 1.2)) / (syllableCount + 1.6)),
    pitch: pitch * (1.1 - 0.05 * position),
    formants: OPEN_VOWEL,
  }))
}

function sing(target: Samples, syllables: readonly Syllable[], breathiness: number, voiceRate: number, random: RandomSource) {
  const throat = createFilter(voiceRate, 1300, 0.6)
  const mouth = [createFilter(voiceRate, 500, 5), createFilter(voiceRate, 1400, 8), createFilter(voiceRate, 2400, 9)]
  const formants = [...syllables[0].formants]
  const openingStep = 1 - Math.exp(-TUNING_INTERVAL / (OPENING_PATIENCE * voiceRate))
  const vowelStep = 1 - Math.exp(-TUNING_INTERVAL / (VOWEL_PATIENCE * voiceRate))
  let position = 0
  let loudness = 0
  let previousLoudness = 0
  let pitch = syllables[0].pitch
  let phase = random()
  for (let index = 0; index < target.length; index += 1) {
    const step = index % TUNING_INTERVAL
    if (step === 0) {
      const time = index / voiceRate
      while (position < syllables.length - 1 && time >= syllables[position + 1].startSeconds) position += 1
      const syllable = syllables[position]
      const isSounding = time >= syllable.startSeconds && time < syllable.startSeconds + syllable.seconds * 0.72
      previousLoudness = loudness
      loudness += ((isSounding ? syllable.level : 0) - loudness) * openingStep
      pitch += (syllable.pitch - pitch) * vowelStep
      syllable.formants.forEach((formant, formantIndex) => {
        formants[formantIndex] += (formant - formants[formantIndex]) * vowelStep
        mouth[formantIndex].tune(formants[formantIndex])
      })
    }
    const level = previousLoudness + ((loudness - previousLoudness) * step) / TUNING_INTERVAL
    if (level < 0.0005) continue
    phase += pitch / voiceRate
    if (phase >= 1) phase -= 1
    const buzz = throat.lowpass((phase * 2 - 1) * (1 - breathiness) + noiseFrom(random) * breathiness)
    target[index] += (mouth[0].bandpass(buzz) + mouth[1].bandpass(buzz) * 0.5 + mouth[2].bandpass(buzz) * 0.25) * level
  }
}

function toFullRate(samples: Samples, length: number): Samples {
  const full = new Float32Array(length)
  for (let index = 0; index < length; index += 1) {
    const position = index / VOICE_RATE_SHARE
    const before = Math.min(samples.length - 1, Math.floor(position))
    const after = Math.min(samples.length - 1, before + 1)
    full[index] = samples[before] + (samples[after] - samples[before]) * (position - before)
  }
  return full
}

export function renderMurmur({ seconds, sampleRate, random }: SoundRequest): Samples[] {
  const voiceRate = sampleRate / VOICE_RATE_SHARE
  const channels = [silence(seconds, voiceRate), silence(seconds, voiceRate)]
  for (let talker = 0; talker < TALKER_COUNT; talker += 1) {
    const isHighVoice = talker % 2 === 0
    const pitch = isHighVoice ? randomBetween(random, 175, 235) : randomBetween(random, 98, 140)
    const voice = silence(seconds, voiceRate)
    sing(voice, talk(seconds, pitch, random), 0.16, voiceRate, random)
    const side = (talker + 0.5) / TALKER_COUNT
    const level = randomBetween(random, 0.45, 1)
    channels.forEach((samples, channelIndex) => {
      const gain = level * (channelIndex === 0 ? Math.cos((side * Math.PI) / 2) : Math.sin((side * Math.PI) / 2))
      for (let index = 0; index < samples.length; index += 1) samples[index] += voice[index] * gain
    })
  }
  return channels.map(samples => toFullRate(samples, Math.ceil(seconds * sampleRate)))
}

export function renderLaughter({ seconds, sampleRate, random }: SoundRequest): Samples[] {
  const voiceRate = sampleRate / VOICE_RATE_SHARE
  const voice = silence(seconds, voiceRate)
  sing(voice, laugh(randomBetween(random, 165, 270), random), 0.42, voiceRate, random)
  return [toFullRate(voice, Math.ceil(seconds * sampleRate))]
}
