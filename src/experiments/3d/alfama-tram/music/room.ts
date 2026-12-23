import { createRandom } from '../random'
import type { Samples } from './pluckedString'

interface Reflection {
  seconds: number
  level: number
}

const ROOM_SECONDS = 3.2
const TAIL_START_SECONDS = 0.028
const TAIL_ONSET_SECONDS = 0.028
const CLOSING_FADE_SECONDS = 0.5
const REFLECTION_ENERGY_SHARE = 0.2
const REFLECTION_OPENNESS = 0.4
const REFLECTION_SAMPLES = 24
const ROOM_SEED = 28

const tailBands = [
  { highestFrequency: 160, level: 0, decaySeconds: 1 },
  { highestFrequency: 480, level: 1.1, decaySeconds: 3.1 },
  { highestFrequency: 2000, level: 1, decaySeconds: 2.85 },
  { highestFrequency: 5200, level: 0.6, decaySeconds: 1.6 },
]

const reflectionsByChannel: readonly (readonly Reflection[])[] = [
  [
    { seconds: 0.0231, level: 1 },
    { seconds: 0.0337, level: -0.62 },
    { seconds: 0.0468, level: 0.7 },
    { seconds: 0.0613, level: -0.4 },
    { seconds: 0.0829, level: 0.36 },
  ],
  [
    { seconds: 0.0262, level: 0.88 },
    { seconds: 0.0371, level: 0.66 },
    { seconds: 0.0527, level: -0.6 },
    { seconds: 0.0697, level: 0.44 },
    { seconds: 0.0941, level: -0.32 },
  ],
]

function renderTail(channelIndex: number, sampleRate: number): Samples {
  const random = createRandom(ROOM_SEED + channelIndex)
  const samples = new Float32Array(Math.round(ROOM_SECONDS * sampleRate))
  const start = Math.round(TAIL_START_SECONDS * sampleRate)
  const bands = tailBands.map(({ highestFrequency, level, decaySeconds }) => ({
    openness: 1 - Math.exp((-2 * Math.PI * highestFrequency) / sampleRate),
    shrink: 10 ** (-3 / (decaySeconds * sampleRate)),
    amplitude: level,
    smoothed: 0,
  }))
  for (let index = start; index < samples.length; index += 1) {
    const noise = random() * 2 - 1
    let previousBand = 0
    let sum = 0
    for (const band of bands) {
      band.smoothed += (noise - band.smoothed) * band.openness
      sum += (band.smoothed - previousBand) * band.amplitude
      previousBand = band.smoothed
      band.amplitude *= band.shrink
    }
    const onset = 1 - Math.exp((start - index) / (TAIL_ONSET_SECONDS * sampleRate))
    const closing = Math.min(1, (samples.length - 1 - index) / (CLOSING_FADE_SECONDS * sampleRate))
    samples[index] = sum * onset * closing
  }
  return samples
}

function addReflections(samples: Samples, reflections: readonly Reflection[], sampleRate: number) {
  const tailEnergy = samples.reduce((sum, sample) => sum + sample * sample, 0)
  const levelEnergy = reflections.reduce((sum, { level }) => sum + level * level, 0)
  const keptEnergy = REFLECTION_OPENNESS / (2 - REFLECTION_OPENNESS)
  const scale = Math.sqrt((tailEnergy * REFLECTION_ENERGY_SHARE) / (levelEnergy * keptEnergy))
  for (const { seconds, level } of reflections) {
    const start = Math.round(seconds * sampleRate)
    let ringing = level * scale * REFLECTION_OPENNESS
    for (let index = start; index < start + REFLECTION_SAMPLES; index += 1) {
      samples[index] += ringing
      ringing *= 1 - REFLECTION_OPENNESS
    }
  }
  return samples
}

export function renderRoom(sampleRate: number): Samples[] {
  return reflectionsByChannel.map((reflections, channelIndex) =>
    addReflections(renderTail(channelIndex, sampleRate), reflections, sampleRate),
  )
}
