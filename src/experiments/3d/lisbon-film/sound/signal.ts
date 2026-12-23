import type { RandomSource } from '../../alfama-tram/random'
import type { Samples } from '../../alfama-tram/music/pluckedString'

export type { Samples } from '../../alfama-tram/music/pluckedString'

export interface SoundRequest {
  seconds: number
  sampleRate: number
  random: RandomSource
}

export const TUNING_INTERVAL = 32

const HIGHEST_CUTOFF_SHARE = 0.45
const BRUSH_SOFTNESS = 2.8

export const silence = (seconds: number, sampleRate: number): Samples => new Float32Array(Math.ceil(seconds * sampleRate))

export const noiseFrom = (random: RandomSource) => random() * 2 - 1

export function swell(progress: number) {
  const inside = Math.min(1, Math.max(0, progress))
  return inside * inside * (3 - 2 * inside)
}

export function createFilter(sampleRate: number, frequency: number, sharpness = 0.7) {
  let damping = 1
  let feedthrough = 1
  let bandShare = 0
  let lowShare = 0
  let firstMemory = 0
  let secondMemory = 0
  let band = 0
  let low = 0

  const tune = (nextFrequency: number, nextSharpness = sharpness) => {
    const opening = Math.tan(Math.PI * Math.min(HIGHEST_CUTOFF_SHARE, nextFrequency / sampleRate))
    damping = 1 / nextSharpness
    feedthrough = 1 / (1 + opening * (opening + damping))
    bandShare = opening * feedthrough
    lowShare = opening * bandShare
  }
  const push = (sample: number) => {
    const difference = sample - secondMemory
    band = feedthrough * firstMemory + bandShare * difference
    low = secondMemory + bandShare * firstMemory + lowShare * difference
    firstMemory = 2 * band - firstMemory
    secondMemory = 2 * low - secondMemory
  }
  tune(frequency)

  return {
    tune,
    lowpass(sample: number) {
      push(sample)
      return low
    },
    bandpass(sample: number) {
      push(sample)
      return band * damping
    },
    highpass(sample: number) {
      push(sample)
      return sample - damping * band - low
    },
  }
}

export function createWander(random: RandomSource, changesPerSecond: number, sampleRate: number) {
  const step = changesPerSecond / sampleRate
  let progress = random()
  let previous = noiseFrom(random)
  let next = noiseFrom(random)
  return (samples = 1) => {
    progress += step * samples
    while (progress >= 1) {
      progress -= 1
      previous = next
      next = noiseFrom(random)
    }
    return previous + (next - previous) * swell(progress)
  }
}

export interface Ringing {
  frequency: number
  level: number
  decaySeconds: number
}

export function strike(target: Samples, startSeconds: number, sampleRate: number, softness: number, modes: readonly Ringing[]) {
  const start = Math.round(startSeconds * sampleRate)
  for (const { frequency, level, decaySeconds } of modes) {
    const turn = (2 * Math.PI * frequency) / sampleRate
    const shrink = Math.exp(-1 / (decaySeconds * sampleRate))
    const end = Math.min(target.length, start + Math.ceil(decaySeconds * 9 * sampleRate))
    let strength = level
    for (let index = Math.max(0, start); index < end; index += 1) {
      const elapsed = index - start
      target[index] += Math.sin(turn * elapsed) * strength * swell(elapsed / (softness * sampleRate))
      strength *= shrink
    }
  }
}

export interface Brush {
  startSeconds: number
  riseSeconds: number
  fallSeconds: number
  level: number
  frequency: number
  sharpness: number
}

export function brush(target: Samples, { sampleRate, random }: SoundRequest, stroke: Brush) {
  const { startSeconds, riseSeconds, fallSeconds, level, frequency, sharpness } = stroke
  const start = Math.round(startSeconds * sampleRate)
  const end = Math.min(target.length, start + Math.ceil((riseSeconds + fallSeconds) * sampleRate))
  const band = createFilter(sampleRate, frequency, sharpness)
  const softness = createFilter(sampleRate, frequency * BRUSH_SOFTNESS)
  for (let index = Math.max(0, start); index < end; index += 1) {
    const elapsed = (index - start) / sampleRate
    const envelope = elapsed < riseSeconds ? swell(elapsed / riseSeconds) : (1 - (elapsed - riseSeconds) / fallSeconds) ** 3
    target[index] += softness.lowpass(band.bandpass(noiseFrom(random))) * envelope * level
  }
}
