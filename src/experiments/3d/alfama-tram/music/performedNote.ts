import type { RandomSource } from '../random'

export type PluckedInstrumentName = 'guitarra' | 'viola' | 'baixo'
export type InstrumentName = PluckedInstrumentName | 'cello'

export interface PerformedNote {
  instrument: InstrumentName
  pitch: number
  time: number
  seconds: number
  loudness: number
  tuningCents: number
  swayCents: number
  slideFromPitch?: number
}

export function drift(random: RandomSource, spread: number) {
  return (random() + random() - 1) * spread
}
