import { FILM_SECONDS, atBar } from '../screenplay/timing'
import type { LastingSound, MomentarySound } from './soundKinds'

export interface Place {
  side: number
  distance: number
}

interface CueSettings {
  level: number
  place: Place
  movesTo?: Place
}

export interface LastingCue extends CueSettings {
  kind: LastingSound
  from: number
  to: number
  fadeIn: number
  fadeOut: number
}

export interface MomentaryCue extends CueSettings {
  kind: MomentarySound
  times: readonly number[]
}

export type Cue = LastingCue | MomentaryCue

const stepsDownTheStreet = [
  35.37, 35.72, 36.07, 36.8, 37.15, 37.52, 38.45, 38.8, 39.79, 40.09, 40.39, 40.71, 41.01, 41.32, 41.62, 41.94, 42.24, 42.56, 42.86, 43.17, 43.47, 43.79, 44.28, 44.68, 45.08, 45.48, 45.88, 46.28, 46.68, 47.08, 47.48,
]
const PEG_POPS = atBar(9)

export const cues: readonly Cue[] = [
  { kind: 'air', from: 0, to: 5.4, fadeIn: 1.2, fadeOut: 3.4, level: -40, place: { side: 0, distance: 0.15 } },
  { kind: 'air', from: 2.4, to: atBar(4) + 3, fadeIn: 2.4, fadeOut: 5, level: -48, place: { side: 0, distance: 0.2 } },
  { kind: 'water', from: 0.1, to: 9.4, fadeIn: 1, fadeOut: 7, level: -42, place: { side: 0, distance: 0.35 } },
  { kind: 'gull', times: [0.85], level: -41, place: { side: -0.55, distance: 0.6 }, movesTo: { side: -0.35, distance: 0.65 } },
  { kind: 'gull', times: [2.05], level: -45, place: { side: 0.5, distance: 0.75 } },
  { kind: 'gull', times: [5.5], level: -51, place: { side: 0.15, distance: 0.85 } },

  { kind: 'tramClimbing', from: atBar(5) - 1.2, to: atBar(7) + 0.4, fadeIn: 3.4, fadeOut: 1.6, level: -34, place: { side: -0.45, distance: 0.75 }, movesTo: { side: 0.1, distance: 0.2 } },
  { kind: 'tramBell', times: [20.2], level: -38, place: { side: -0.3, distance: 0.45 } },
  { kind: 'tramLeaving', from: atBar(7) - 0.8, to: atBar(8) + 5, fadeIn: 1.6, fadeOut: 4.6, level: -36, place: { side: 0.1, distance: 0.35 }, movesTo: { side: 0.6, distance: 0.95 } },

  { kind: 'gust', from: PEG_POPS - 2.9, to: PEG_POPS + 1.1, fadeIn: 0.5, fadeOut: 0.6, level: -37, place: { side: -0.2, distance: 0.1 }, movesTo: { side: 0.3, distance: 0.1 } },
  { kind: 'pegSnap', times: [PEG_POPS], level: -35, place: { side: 0.1, distance: 0.05 } },
  { kind: 'flutter', from: PEG_POPS + 0.06, to: atBar(9, 3), fadeIn: 0.12, fadeOut: 0.6, level: -36, place: { side: 0.1, distance: 0.15 }, movesTo: { side: -0.4, distance: 0.4 } },
  { kind: 'flutter', from: atBar(9, 3), to: atBar(10, 2) + 1.2, fadeIn: 0.5, fadeOut: 1.8, level: -34, place: { side: 0.45, distance: 0.15 }, movesTo: { side: -0.6, distance: 0.55 } },
  { kind: 'softStep', times: stepsDownTheStreet, level: -33, place: { side: 0.05, distance: 0.25 } },
  { kind: 'flutter', from: atBar(11, 3), to: atBar(12, 2) + 0.3, fadeIn: 0.4, fadeOut: 1, level: -36, place: { side: 0.5, distance: 0.25 }, movesTo: { side: -0.4, distance: 0.45 } },
  { kind: 'softStep', times: [47.87, 48.68, 49.28, 50.32, 50.67], level: -36, place: { side: 0.25, distance: 0.3 } },

  { kind: 'gust', from: atBar(14) - 1.1, to: atBar(14) + 1.3, fadeIn: 0.4, fadeOut: 0.6, level: -35, place: { side: 0.3, distance: 0.1 }, movesTo: { side: -0.5, distance: 0.2 } },
  { kind: 'softStep', times: [56.16, 56.55, 56.91, 57.3, 57.66, 58.05, 58.41, 58.8, 59.16], level: -32, place: { side: 0.1, distance: 0.3 }, movesTo: { side: 0, distance: 0.15 } },
  { kind: 'flutter', from: 57, to: 59.3, fadeIn: 0.7, fadeOut: 0.9, level: -32, place: { side: 0.25, distance: 0.4 }, movesTo: { side: -0.25, distance: 0.1 } },
  { kind: 'softStep', times: [59.52, 59.87, 60.22, 60.58, 60.93, 61.28, 61.7, 62.3, 63], level: -33, place: { side: 0.2, distance: 0.4 }, movesTo: { side: -0.05, distance: 0.3 } },
  { kind: 'breath', times: [61.35, 62.8, 64.35], level: -39, place: { side: 0, distance: 0.12 } },
  { kind: 'flutter', from: 65, to: 70, fadeIn: 0.7, fadeOut: 2.4, level: -31, place: { side: -0.1, distance: 0.1 }, movesTo: { side: -0.35, distance: 0.8 } },

  { kind: 'water', from: atBar(18, 4), to: atBar(20, 4) + 1.4, fadeIn: 1.8, fadeOut: 2, level: -38, place: { side: -0.15, distance: 0.7 } },
  { kind: 'flutter', from: 77.6, to: 78.5, fadeIn: 0.4, fadeOut: 0.5, level: -39, place: { side: -0.4, distance: 0.35 }, movesTo: { side: 0.5, distance: 0.4 } },
  { kind: 'clothLanding', times: [80.4], level: -34, place: { side: 0.1, distance: 0.1 } },

  { kind: 'air', from: 81.4, to: atBar(26), fadeIn: 2, fadeOut: 5, level: -48, place: { side: 0, distance: 0.5 } },
  { kind: 'crickets', from: 82, to: atBar(26) + 2, fadeIn: 2.4, fadeOut: 5, level: -53, place: { side: 0, distance: 0.45 } },
  { kind: 'murmur', from: 82.8, to: atBar(25) + 3, fadeIn: 5, fadeOut: 5, level: -47, place: { side: -0.35, distance: 0.95 } },
  { kind: 'workStep', times: [90.22, 90.88, 91.52, 92.18, 92.85, 93.52, 94.66], level: -35, place: { side: -0.25, distance: 0.2 }, movesTo: { side: -0.05, distance: 0.12 } },

  { kind: 'softStep', times: [97.13, 97.5, 97.83], level: -41, place: { side: 0.1, distance: 0.3 } },
  { kind: 'softStep', times: [109.53, 110, 110.5, 110.96, 111.46, 111.93, 112.43, 112.9, 113.4, 113.86], level: -40, place: { side: 0.05, distance: 0.4 } },
  { kind: 'workStep', times: [109.36, 109.83, 110.33, 110.8, 111.3, 111.76, 112.26, 112.73, 113.23, 113.7], level: -42, place: { side: -0.05, distance: 0.4 } },
  { kind: 'murmur', from: atBar(28) - 1.4, to: 125.4, fadeIn: 3.2, fadeOut: 5, level: -43, place: { side: 0, distance: 0.45 }, movesTo: { side: 0, distance: 0.85 } },
  { kind: 'laughter', times: [111.6], level: -45, place: { side: 0.55, distance: 0.6 } },
  { kind: 'laughter', times: [116.3], level: -46, place: { side: -0.6, distance: 0.6 } },
  { kind: 'laughter', times: [120.9], level: -49, place: { side: 0.35, distance: 0.75 } },
  { kind: 'glasses', times: [112.7], level: -48, place: { side: -0.5, distance: 0.55 } },
  { kind: 'glasses', times: [115.2, 118.6], level: -49, place: { side: 0.6, distance: 0.6 } },
  { kind: 'glasses', times: [122.2], level: -53, place: { side: -0.2, distance: 0.8 } },

  { kind: 'air', from: atBar(32) - 0.7, to: FILM_SECONDS - 0.2, fadeIn: 1.6, fadeOut: 4, level: -51, place: { side: 0, distance: 0.2 } },
  { kind: 'water', from: atBar(32) - 0.4, to: FILM_SECONDS - 0.6, fadeIn: 1.6, fadeOut: 4, level: -52, place: { side: 0, distance: 0.5 } },
  { kind: 'farBell', times: [128], level: -52, place: { side: -0.4, distance: 0.75 } },
]
