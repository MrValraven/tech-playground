import type { BodyDesign } from './bodyResonance'
import type { PluckedInstrumentName } from './performedNote'
import { pitchFromName, ratioFromCents } from './pitches'
import type { Pluck } from './pluckExcitation'

export interface StringLayer {
  pitchRatio: number
  decaySeconds: number
  trebleDecaySeconds: number
  gains: readonly number[]
}

export interface PluckedInstrument {
  body: BodyDesign
  pluck: Pluck
  stiffness: number
  trebleFrequency: number
  layersFor: (pitch: number, frequency: number) => StringLayer[]
}

const COURSE_DETUNE_CENTS = 1

const lowestUnisonCoursePitch = pitchFromName('E4')

const guitarra: PluckedInstrument = {
  body: {
    seconds: 0.13,
    directLevel: 0.75,
    strongModes: [
      { frequency: 178, gain: 0.8, sharpness: 9 },
      { frequency: 268, gain: 1.4, sharpness: 13 },
      { frequency: 395, gain: 1.35, sharpness: 15 },
      { frequency: 540, gain: 1.2, sharpness: 16 },
      { frequency: 720, gain: 1.1, sharpness: 17 },
      { frequency: 965, gain: 0.95, sharpness: 18 },
    ],
    denseModeCount: 34,
    denseGains: [
      [420, 0.7],
      [1200, 0.8],
      [2000, 0.45],
      [3000, 1.25],
      [4200, 0.6],
      [7000, 0.15],
    ],
  },
  pluck: { position: 0.125, softness: 0.24, scrapeLevel: 0.11, scrapeSeconds: 0.0011 },
  stiffness: 0.3,
  trebleFrequency: 5000,
  layersFor: (pitch, frequency) => {
    const isOctavePair = pitch < lowestUnisonCoursePitch
    const sustain = Math.sqrt(440 / frequency)
    const detune = COURSE_DETUNE_CENTS * sustain
    const level = isOctavePair ? 0.36 : 0.5
    const lowerRatio = ratioFromCents(-detune)
    const upperRatio = (isOctavePair ? 2 : 1) * ratioFromCents(detune)
    return [
      { pitchRatio: lowerRatio, decaySeconds: 3.2 * sustain, trebleDecaySeconds: 0.8, gains: [0.55, 0.41] },
      { pitchRatio: lowerRatio, decaySeconds: 11 * sustain, trebleDecaySeconds: 2.4, gains: [0.85, 0.64] },
      { pitchRatio: upperRatio, decaySeconds: 2.8 * sustain, trebleDecaySeconds: 0.8, gains: [0.3 * level, 0.65 * level] },
      { pitchRatio: upperRatio, decaySeconds: 9.5 * sustain, trebleDecaySeconds: 2.1, gains: [0.47 * level, level] },
    ]
  },
}

const viola: PluckedInstrument = {
  body: {
    seconds: 0.2,
    directLevel: 0.6,
    strongModes: [
      { frequency: 99, gain: 1.9, sharpness: 11 },
      { frequency: 196, gain: 1.9, sharpness: 15 },
      { frequency: 248, gain: 1.1, sharpness: 17 },
      { frequency: 372, gain: 1.1, sharpness: 18 },
      { frequency: 515, gain: 0.9, sharpness: 18 },
    ],
    denseModeCount: 26,
    denseGains: [
      [450, 0.5],
      [1000, 0.5],
      [2200, 0.35],
      [4500, 0.1],
    ],
  },
  pluck: { position: 0.23, softness: 0.7, scrapeLevel: 0.03, scrapeSeconds: 0.002 },
  stiffness: 0,
  trebleFrequency: 2500,
  layersFor: (_, frequency) => {
    const sustain = (110 / frequency) ** 0.4
    return [
      { pitchRatio: 1, decaySeconds: 10 * sustain, trebleDecaySeconds: 1, gains: [0.75] },
      { pitchRatio: ratioFromCents(0.8), decaySeconds: 2.6 * sustain, trebleDecaySeconds: 0.35, gains: [0.42] },
    ]
  },
}

const baixo: PluckedInstrument = {
  body: {
    seconds: 0.24,
    directLevel: 0.6,
    strongModes: [
      { frequency: 62, gain: 0.8, sharpness: 7 },
      { frequency: 104, gain: 1.4, sharpness: 10 },
      { frequency: 168, gain: 1.3, sharpness: 12 },
      { frequency: 230, gain: 1, sharpness: 13 },
      { frequency: 340, gain: 0.7, sharpness: 14 },
    ],
    denseModeCount: 14,
    denseGains: [
      [380, 0.4],
      [900, 0.3],
      [2000, 0.1],
    ],
  },
  pluck: { position: 0.18, softness: 0.88, scrapeLevel: 0.006, scrapeSeconds: 0.003 },
  stiffness: 0,
  trebleFrequency: 1200,
  layersFor: (_, frequency) => {
    const sustain = (60 / frequency) ** 0.35
    return [
      { pitchRatio: 1, decaySeconds: 10 * sustain, trebleDecaySeconds: 1, gains: [0.7] },
      { pitchRatio: ratioFromCents(0.7), decaySeconds: 2.4 * sustain, trebleDecaySeconds: 0.35, gains: [0.45] },
    ]
  },
}

export const pluckedInstruments: Record<PluckedInstrumentName, PluckedInstrument> = { guitarra, viola, baixo }
