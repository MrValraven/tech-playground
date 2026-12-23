import { randomBetween } from '../../alfama-tram/random'
import { brush, createFilter, noiseFrom, silence, strike, swell } from './signal'
import type { Samples, SoundRequest } from './signal'

interface Shoe {
  heelFrequency: number
  heelLevel: number
  tapLevel: number
  tapFrequency: number
  soleFrequency: number
  soleLevel: number
  soleDelay: number
}

const softShoe: Shoe = {
  heelFrequency: 148,
  heelLevel: 0.55,
  tapLevel: 0.1,
  tapFrequency: 1050,
  soleFrequency: 1250,
  soleLevel: 0.72,
  soleDelay: 0.075,
}

const workShoe: Shoe = {
  heelFrequency: 96,
  heelLevel: 1,
  tapLevel: 0.24,
  tapFrequency: 1320,
  soleFrequency: 820,
  soleLevel: 0.85,
  soleDelay: 0.115,
}

function flapEnvelope({ seconds, sampleRate, random }: SoundRequest) {
  const envelope = silence(seconds, sampleRate)
  let excitement = 0.6
  for (let time = 0; time < seconds; ) {
    excitement = Math.min(1, Math.max(0.25, excitement + randomBetween(random, -0.3, 0.3)))
    const peakSeconds = randomBetween(random, 0.024, 0.046)
    const level = excitement * randomBetween(random, 0.5, 1)
    const start = Math.round(time * sampleRate)
    const end = Math.min(envelope.length, start + Math.round(peakSeconds * 9 * sampleRate))
    for (let index = start; index < end; index += 1) {
      const progress = (index - start) / (peakSeconds * sampleRate)
      envelope[index] += level * progress * progress * Math.exp(2 - 2 * progress)
    }
    time += randomBetween(random, 0.1, 0.21) / (0.6 + 0.6 * excitement)
  }
  return envelope
}

export function renderFlutter(request: SoundRequest): Samples[] {
  const { sampleRate, random } = request
  const samples = flapEnvelope(request)
  const body = createFilter(sampleRate, 260, 0.7)
  const weave = createFilter(sampleRate, 760, 0.6)
  const silk = createFilter(sampleRate, 2100, 0.6)
  const softness = createFilter(sampleRate, 4300)
  for (let index = 0; index < samples.length; index += 1) {
    const noise = noiseFrom(random)
    const flap = samples[index]
    const rustle = weave.bandpass(noise) * (0.03 + 0.42 * flap) + silk.bandpass(noise) * (0.012 + 0.16 * flap * flap)
    samples[index] = softness.lowpass(body.bandpass(noise) * flap + rustle)
  }
  return [samples]
}

export function renderClothLanding(request: SoundRequest): Samples[] {
  const { seconds, sampleRate, random } = request
  const samples = silence(seconds, sampleRate)
  const touch = 0.22
  brush(samples, request, { startSeconds: 0, riseSeconds: touch, fallSeconds: 0.32, level: 0.4, frequency: 620, sharpness: 0.7 })
  brush(samples, request, { startSeconds: touch - 0.03, riseSeconds: 0.035, fallSeconds: 0.2, level: 1, frequency: 240, sharpness: 0.9 })
  brush(samples, request, { startSeconds: touch + 0.16, riseSeconds: 0.12, fallSeconds: 0.6, level: 0.2, frequency: 1300, sharpness: 0.6 })
  strike(samples, touch, sampleRate, 0.008, [
    { frequency: 172, level: 0.3, decaySeconds: 0.05 },
    { frequency: randomBetween(random, 610, 640), level: 0.045, decaySeconds: 0.08 },
    { frequency: 1490, level: 0.015, decaySeconds: 0.05 },
  ])
  return [samples]
}

function renderStep(shoe: Shoe, request: SoundRequest): Samples[] {
  const { seconds, sampleRate, random } = request
  const samples = silence(seconds, sampleRate)
  const weight = randomBetween(random, 0.8, 1)
  const pitch = shoe.heelFrequency * randomBetween(random, 0.93, 1.07)
  const tap = shoe.tapFrequency * randomBetween(random, 0.92, 1.08)
  strike(samples, 0, sampleRate, 0.003, [
    { frequency: pitch, level: shoe.heelLevel * weight, decaySeconds: 0.024 },
    { frequency: pitch * 2.3, level: shoe.heelLevel * 0.3 * weight, decaySeconds: 0.012 },
    { frequency: tap, level: shoe.tapLevel * weight, decaySeconds: 0.006 },
    { frequency: tap * 1.63, level: shoe.tapLevel * 0.45 * weight, decaySeconds: 0.004 },
  ])
  brush(samples, request, { startSeconds: 0, riseSeconds: 0.003, fallSeconds: 0.03, level: 0.42 * weight, frequency: shoe.soleFrequency * 1.5, sharpness: 0.7 })
  brush(samples, request, {
    startSeconds: shoe.soleDelay * randomBetween(random, 0.9, 1.15),
    riseSeconds: 0.014,
    fallSeconds: 0.085,
    level: shoe.soleLevel * weight,
    frequency: shoe.soleFrequency,
    sharpness: 0.6,
  })
  return [samples]
}

export const renderSoftStep = (request: SoundRequest) => renderStep(softShoe, request)

export const renderWorkStep = (request: SoundRequest) => renderStep(workShoe, request)

export function renderGlasses({ seconds, sampleRate, random }: SoundRequest): Samples[] {
  const samples = silence(seconds, sampleRate)
  const pitch = randomBetween(random, 1900, 2400)
  for (const { ratio, delay, level } of [
    { ratio: 1, delay: 0, level: 1 },
    { ratio: 1.122, delay: 0.004, level: 0.7 },
  ]) {
    strike(samples, delay, sampleRate, 0.0012, [
      { frequency: pitch * ratio, level, decaySeconds: 0.24 },
      { frequency: pitch * ratio * 1.004, level: level * 0.4, decaySeconds: 0.2 },
      { frequency: pitch * ratio * 2.32, level: level * 0.28, decaySeconds: 0.09 },
      { frequency: pitch * ratio * 4.05, level: level * 0.08, decaySeconds: 0.03 },
    ])
  }
  return [samples]
}

export function renderBreath({ seconds, sampleRate, random }: SoundRequest): Samples[] {
  const samples = silence(seconds, sampleRate)
  const breaths = [
    { start: 0, length: seconds * 0.36, level: 0.55, throat: 1250, mouth: 2500 },
    { start: seconds * 0.42, length: seconds * 0.58, level: 1, throat: 720, mouth: 1450 },
  ]
  for (const { start, length, level, throat, mouth } of breaths) {
    const lower = createFilter(sampleRate, throat, 1.6)
    const upper = createFilter(sampleRate, mouth, 1.4)
    const softness = createFilter(sampleRate, 2600)
    const first = Math.round(start * sampleRate)
    const last = Math.min(samples.length, first + Math.round(length * sampleRate))
    for (let index = first; index < last; index += 1) {
      const progress = (index - first) / (last - first)
      const envelope = swell(progress / 0.34) * swell((1 - progress) / 0.66)
      const noise = noiseFrom(random)
      samples[index] = softness.lowpass(lower.bandpass(noise) + upper.bandpass(noise) * 0.35) * envelope * level
    }
  }
  return [samples]
}
