export const BEATS_PER_BAR = 4
export const BARS_PER_PHRASE = 4
export const BEATS_PER_MINUTE = 60

export const violaShapes = {
  Am: ['A2', 'E3', 'A3', 'C4', 'E4'],
  'Am/G': ['G2', 'E3', 'A3', 'C4', 'E4'],
  'Am/C': ['C3', 'E3', 'A3', 'C4', 'E4'],
  'Am/E': ['E2', 'C3', 'A3', 'C4', 'E4'],
  'A7/C#': ['C#3', 'G3', 'A3', 'C#4', 'E4'],
  Dm: ['D3', 'F3', 'A3', 'D4', 'F4'],
  'Dm/F': ['F2', 'D3', 'A3', 'D4', 'F4'],
  Fmaj7: ['F2', 'C3', 'A3', 'C4', 'E4'],
  F: ['F2', 'C3', 'F3', 'A3', 'C4'],
  G7: ['G2', 'D3', 'G3', 'B3', 'F4'],
  C: ['C3', 'G3', 'C4', 'E4', 'G4'],
  Bb: ['A#2', 'F3', 'A#3', 'D4', 'F4'],
  E7: ['E2', 'B2', 'G#3', 'D4', 'E4'],
  E7b9: ['E2', 'B2', 'G#3', 'D4', 'F4'],
} as const

export type ViolaTouch = 'rolled' | 'hushed' | 'flowing' | 'walking'

export interface ScoreBar {
  chord: keyof typeof violaShapes
  guitarra: string
  baixo: string
  cello?: string
  lingerSeconds?: number
}

export interface ScorePhrase {
  violaTouch: ViolaTouch
  openingLoudness: number
  closingLoudness: number
  closingStretch: number
  bars: readonly ScoreBar[]
}

export const phrases: readonly ScorePhrase[] = [
  {
    violaTouch: 'rolled',
    openingLoudness: 0.4,
    closingLoudness: 0.32,
    closingStretch: 0.3,
    bars: [
      { chord: 'Am', guitarra: 'E5:2.5~ -:0.5 D5:0.5 C5:0.5', baixo: '-:4' },
      { chord: 'Dm/F', guitarra: 'D5:1.5& A4:0.5 B4:0.5 C5:1.5~', baixo: '-:4' },
      { chord: 'E7b9', guitarra: 'B4:1.5~ G#4:0.5 F4:0.5 E4:1.5', baixo: 'E1:4' },
      { chord: 'Am', guitarra: 'A4:3~ -:1', baixo: 'A1:4', lingerSeconds: 0.5 },
    ],
  },
  {
    violaTouch: 'flowing',
    openingLoudness: 0.4,
    closingLoudness: 0.46,
    closingStretch: 0.16,
    bars: [
      { chord: 'Am', guitarra: '-:1 E4:0.5 A4:0.5 C5:1.5~ B4:0.5', baixo: 'A1:3 E2:1' },
      { chord: 'Am/G', guitarra: 'A4:0.5 B4:0.5 E5:2.5~ D5:0.5', baixo: 'G1:4' },
      { chord: 'Fmaj7', guitarra: 'C5:1 A4:0.5 C5:0.5 E5:1.5^ D5:0.5', baixo: 'F1:3 C2:1', cello: 'A3:4' },
      { chord: 'E7', guitarra: 'B4:3~ -:1', baixo: 'E1:2 G#1:1 B1:1', cello: 'G#3:4', lingerSeconds: 0.25 },
    ],
  },
  {
    violaTouch: 'flowing',
    openingLoudness: 0.52,
    closingLoudness: 0.48,
    closingStretch: 0.24,
    bars: [
      { chord: 'Dm', guitarra: '-:0.5 A4:0.5 D5:0.5 E5:0.5 F5:1.5~ E5:0.5', baixo: 'D2:3 A1:1', cello: 'A3:4' },
      { chord: 'Am/C', guitarra: 'E5:1.5& C5:0.5 A4:2~', baixo: 'C2:4', cello: 'E3:4' },
      { chord: 'E7b9', guitarra: 'G#4:0.5 B4:0.5 F5:1.5~ E5:0.5 D5:0.5 B4:0.5', baixo: 'B1:2 E1:2', cello: 'F3:2 E3:2' },
      { chord: 'Am', guitarra: 'C5:0.5 B4:0.5 A4:2.5~ -:0.5', baixo: 'A1:3 B1:1', cello: 'E3:3 -:1' },
    ],
  },
  {
    violaTouch: 'walking',
    openingLoudness: 0.56,
    closingLoudness: 0.72,
    closingStretch: 0.08,
    bars: [
      { chord: 'A7/C#', guitarra: '-:0.5 A4:0.5 C#5:0.5 E5:0.5 G5:1.5~ F5:0.5', baixo: 'C#2:3 A1:1', cello: 'G3:4' },
      { chord: 'Dm', guitarra: 'F5:1 E5:0.5 F5:0.5 A5:1.5^ G5:0.5', baixo: 'D2:3 F2:1', cello: 'F3:2 A3:2' },
      { chord: 'G7', guitarra: 'F5:1.5~ E5:0.5 D5:0.5 B4:0.5 D5:0.5 F5:0.5', baixo: 'G1:3 B1:1', cello: 'B3:3 D4:1' },
      { chord: 'C', guitarra: 'E5+C5:3~ G4:0.5 C5:0.5', baixo: 'C2:2 G1:1 E1:1', cello: 'C4:2 G3:2' },
    ],
  },
  {
    violaTouch: 'walking',
    openingLoudness: 0.76,
    closingLoudness: 0.92,
    closingStretch: 0.42,
    bars: [
      { chord: 'F', guitarra: 'C5:0.5 F5:0.5 A5:2.5* G5:0.5', baixo: 'F1:3 A1:1', cello: 'A3:2 C4:2' },
      { chord: 'Dm', guitarra: 'F5:0.5 E5:0.5 D5:0.5 F5:0.5 A5:0.5 C6:1.5~', baixo: 'D2:3 C2:1', cello: 'D4:4', lingerSeconds: 0.45 },
      { chord: 'Bb', guitarra: 'A#5:1.5^ A5:0.5 F5:1 D5:1~', baixo: 'A#1:3 F1:1', cello: 'D4:4' },
      { chord: 'E7b9', guitarra: 'E5:1 F5:0.5 E5:0.5 D5:0.5 B4:0.5 G#4:1~', baixo: 'E1:4', cello: 'B3:1.5 G#3:2.5', lingerSeconds: 1.1 },
    ],
  },
  {
    violaTouch: 'hushed',
    openingLoudness: 0.28,
    closingLoudness: 0.4,
    closingStretch: 0.2,
    bars: [
      { chord: 'Am', guitarra: '-:1 E4:0.5 A4:0.5 C5:2~', baixo: 'A1:4' },
      { chord: 'Am/G', guitarra: 'B4:0.5 A4:0.5 E4:2.5~ -:0.5', baixo: 'G1:4', cello: 'E3:2 C4:2' },
      { chord: 'Fmaj7', guitarra: '-:0.5 A4:0.5 C5:0.5 E5:0.5 A5:1.5~ G5:0.5', baixo: 'F1:4', cello: 'A3:4' },
      { chord: 'E7', guitarra: 'F5:0.5 E5:0.5 D5:0.5 C5:0.5 B4:2~', baixo: 'E1:3 C2:1', cello: 'G#3:2 D4:2' },
    ],
  },
  {
    violaTouch: 'flowing',
    openingLoudness: 0.62,
    closingLoudness: 0.44,
    closingStretch: 0.32,
    bars: [
      { chord: 'Dm', guitarra: 'D5:1^ F5:1 A5:1.5~ F5:0.5', baixo: 'D2:3 A1:1', cello: 'D4:2 A3:2' },
      { chord: 'Am/C', guitarra: 'E5:2.5~ D5:0.5 C5:0.5 A4:0.5', baixo: 'C2:4', cello: 'A3:4' },
      { chord: 'E7b9', guitarra: 'B4:1 F5:1.5& E5:0.5 D5:0.5 G#4:0.5', baixo: 'B1:2 E1:2', cello: 'G#3:2 B3:2' },
      { chord: 'Am', guitarra: 'A4:3~ -:1', baixo: 'A1:2 C2:1 E2:1', cello: 'A3:4', lingerSeconds: 0.4 },
    ],
  },
  {
    violaTouch: 'rolled',
    openingLoudness: 0.36,
    closingLoudness: 0.24,
    closingStretch: 0.55,
    bars: [
      { chord: 'Dm/F', guitarra: 'A4:0.5 F4:0.5 D5:2~ C5:1', baixo: 'F1:4', cello: 'A3:2 D3:2' },
      { chord: 'Am/E', guitarra: 'C5:1.5~ B4:0.5 A4:0.5 E4:1.5', baixo: 'E1:4', cello: 'E3:4' },
      { chord: 'E7', guitarra: 'G#4:1 B4:1 D5:1^ C5:0.5 B4:0.5', baixo: 'E1:4', cello: 'D3:2 G#2:2', lingerSeconds: 0.5 },
      { chord: 'Am', guitarra: 'A4+E4:4~', baixo: 'A1:4', cello: 'A2:4' },
    ],
  },
]

export const scoreBars = phrases.flatMap(({ bars, violaTouch }) => bars.map(bar => ({ ...bar, violaTouch })))
