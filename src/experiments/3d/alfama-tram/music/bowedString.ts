import { createRandom, randomBetween } from '../random'
import type { RandomSource } from '../random'
import { renderBody } from './bodyResonance'
import type { BodyDesign } from './bodyResonance'
import { frequencyOfPitch } from './pitches'
import type { Samples } from './pluckedString'

const LOOP_SECONDS = 2.6
const TABLE_LENGTH = 2048
const HIGHEST_HARMONIC_FREQUENCY = 6500
const MOST_HARMONICS = 60
const BOW_POSITION = 0.11
const WANDER_WAVES = 9
const WANDER_POINTS = 512
const WANDER_PERIODS = 0.018
const NOISE_LEVEL = 0.2
const NOISE_OPENNESS = 0.22
const TARGET_LEVEL = 0.2

const celloBody: BodyDesign = {
  seconds: 0.22,
  directLevel: 0.35,
  strongModes: [
    { frequency: 98, gain: 1.5, sharpness: 9 },
    { frequency: 172, gain: 1.7, sharpness: 12 },
    { frequency: 222, gain: 1.5, sharpness: 13 },
    { frequency: 305, gain: 1.2, sharpness: 12 },
    { frequency: 440, gain: 1, sharpness: 12 },
    { frequency: 610, gain: 0.9, sharpness: 12 },
  ],
  denseModeCount: 30,
  denseGains: [
    [500, 0.55],
    [1200, 0.45],
    [2300, 0.4],
    [5000, 0.08],
  ],
}

function renderWaveTable(frequency: number, random: RandomSource) {
  const table = new Float64Array(TABLE_LENGTH + 1)
  const harmonicCount = Math.min(MOST_HARMONICS, Math.floor(HIGHEST_HARMONIC_FREQUENCY / frequency))
  for (let harmonic = 1; harmonic <= harmonicCount; harmonic += 1) {
    const bowShape = 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * harmonic * BOW_POSITION))
    const amplitude = (bowShape * randomBetween(random, 0.75, 1.25)) / harmonic ** 1.15
    const phase = randomBetween(random, -0.5, 0.5)
    for (let index = 0; index <= TABLE_LENGTH; index += 1) {
      table[index] += amplitude * Math.sin((2 * Math.PI * harmonic * index) / TABLE_LENGTH + phase)
    }
  }
  return table
}

function readTable(table: Float64Array, turns: number) {
  const position = (turns - Math.floor(turns)) * TABLE_LENGTH
  const before = Math.floor(position)
  return table[before] + (table[before + 1] - table[before]) * (position - before)
}

function createWander(random: RandomSource) {
  const waves = Array.from({ length: WANDER_WAVES }, (_, waveIndex) => ({
    cycles: waveIndex + 1,
    phase: randomBetween(random, 0, 2 * Math.PI),
    amplitude: randomBetween(random, 0.5, 1) / Math.sqrt(waveIndex + 1),
  }))
  const points = Float64Array.from({ length: WANDER_POINTS + 1 }, (_, pointIndex) =>
    waves.reduce(
      (sum, { cycles, phase, amplitude }) =>
        sum + amplitude * Math.sin((2 * Math.PI * cycles * pointIndex) / WANDER_POINTS + phase),
      0,
    ),
  )
  return (share: number) => {
    const before = Math.floor(share * WANDER_POINTS)
    return points[before] + (points[before + 1] - points[before]) * (share * WANDER_POINTS - before)
  }
}

function renderBowNoise(length: number, random: RandomSource) {
  const noise = Float64Array.from({ length }, () => random() * 2 - 1)
  let smoothed = 0
  for (let step = 0; step < length * 2; step += 1) {
    const index = step % length
    smoothed += (noise[index] - smoothed) * NOISE_OPENNESS
    if (step >= length) noise[index] = smoothed
  }
  return noise
}

export function renderBowedLoop(pitch: number, sampleRate: number): Samples[] {
  const random = createRandom(pitch)
  const frequency = frequencyOfPitch(pitch)
  const periodCount = Math.round(LOOP_SECONDS * frequency)
  const samples = new Float32Array(Math.round((periodCount * sampleRate) / frequency))
  const firstTable = renderWaveTable(frequency, random)
  const secondTable = renderWaveTable(frequency, random)
  const wanderPitch = createWander(random)
  const wanderTone = createWander(random)
  const wanderLevel = createWander(random)
  const noise = renderBowNoise(samples.length, random)
  let energy = 0
  for (let index = 0; index < samples.length; index += 1) {
    const share = index / samples.length
    const turns = periodCount * share + WANDER_PERIODS * wanderPitch(share)
    const blend = 0.5 + 0.25 * wanderTone(share)
    const tone = readTable(firstTable, turns) * blend + readTable(secondTable, turns) * (1 - blend)
    const slip = 0.7 + 0.3 * Math.sin(2 * Math.PI * turns)
    samples[index] = tone * (1 + 0.05 * wanderLevel(share)) + noise[index] * slip * NOISE_LEVEL
    energy += samples[index] ** 2
  }
  const scale = TARGET_LEVEL / Math.sqrt(energy / samples.length)
  return [samples.map(sample => sample * scale)]
}

export function renderCelloBody(sampleRate: number): Samples[] {
  return [Float32Array.from(renderBody(celloBody, sampleRate, createRandom(celloBody.denseModeCount)))]
}
