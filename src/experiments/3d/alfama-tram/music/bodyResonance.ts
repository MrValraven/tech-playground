import { randomBetween } from '../random'
import type { RandomSource } from '../random'

export interface BodyMode {
  frequency: number
  gain: number
  sharpness: number
}

export interface BodyDesign {
  seconds: number
  directLevel: number
  strongModes: readonly BodyMode[]
  denseModeCount: number
  denseGains: readonly (readonly [frequency: number, gain: number])[]
}

interface DecayingPartial {
  angle: number
  amplitude: number
  decaySamples: number
  phase: number
}

const LOWEST_DENSE_SHARPNESS = 12
const HIGHEST_DENSE_SHARPNESS = 22
const FADE_START_SHARE = 0.7

function gainAt(frequency: number, gains: BodyDesign['denseGains']) {
  const upperIndex = Math.max(1, gains.findIndex(([edge]) => edge >= frequency))
  const [lowerFrequency, lowerGain] = gains[upperIndex - 1]
  const [upperFrequency, upperGain] = gains[upperIndex]
  const share = Math.log(frequency / lowerFrequency) / Math.log(upperFrequency / lowerFrequency)
  return lowerGain + (upperGain - lowerGain) * share
}

function scatterDenseModes({ denseModeCount, denseGains }: BodyDesign, random: RandomSource): BodyMode[] {
  const lowest = denseGains[0][0]
  const highest = denseGains[denseGains.length - 1][0]
  return Array.from({ length: denseModeCount }, (_, modeIndex) => {
    const frequency = lowest * (highest / lowest) ** ((modeIndex + random()) / denseModeCount)
    return {
      frequency,
      gain: gainAt(frequency, denseGains) * randomBetween(random, 0.7, 1.3),
      sharpness: randomBetween(random, LOWEST_DENSE_SHARPNESS, HIGHEST_DENSE_SHARPNESS),
    }
  })
}

export function addDecayingPartial(target: Float32Array | Float64Array, partial: DecayingPartial) {
  const { angle, amplitude, decaySamples, phase } = partial
  const shrink = Math.exp(-1 / decaySamples)
  const feedback = 2 * shrink * Math.cos(angle)
  const shrinkSquared = shrink * shrink
  let previous = (amplitude * Math.sin(phase - angle)) / shrink
  let current = amplitude * Math.sin(phase)
  for (let index = 0; index < target.length; index += 1) {
    target[index] += current
    const next = feedback * current - shrinkSquared * previous
    previous = current
    current = next
  }
}

export function renderBody(design: BodyDesign, sampleRate: number, random: RandomSource) {
  const samples = new Float64Array(Math.round(design.seconds * sampleRate))
  const modes = [...design.strongModes, ...scatterDenseModes(design, random)]
  for (const { frequency, gain, sharpness } of modes) {
    const decaySamples = (sharpness / (Math.PI * frequency)) * sampleRate
    addDecayingPartial(samples, {
      angle: (2 * Math.PI * frequency) / sampleRate,
      amplitude: (gain * 2) / decaySamples,
      decaySamples,
      phase: Math.PI / 2,
    })
  }
  const fadeStart = Math.ceil(samples.length * FADE_START_SHARE)
  for (let index = fadeStart; index < samples.length; index += 1) {
    samples[index] *= (samples.length - index) / (samples.length - fadeStart)
  }
  samples[0] += design.directLevel
  return samples
}
