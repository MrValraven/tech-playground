import { pitchFromName } from './pitches'
import { BEATS_PER_BAR, scoreBars } from './score'
import type { ScoreBar } from './score'

const ornamentsByMark = { '': 'plain', '*': 'tremolo', '~': 'gemido', '^': 'grace', '&': 'mordent' } as const

type OrnamentMark = keyof typeof ornamentsByMark

export interface WrittenNote {
  beat: number
  beats: number
  pitches: number[]
  ornament: (typeof ornamentsByMark)[OrnamentMark]
}

function readBar(bar: string, firstBeat: number) {
  const notes: WrittenNote[] = []
  let beat = firstBeat
  for (const token of bar.split(' ')) {
    const [, names, length, mark] = /^([^:]+):([\d.]+)([*~^&]?)$/.exec(token) ?? []
    if (!names) throw new Error(`"${token}" is not a written note`)
    const beats = Number(length)
    if (names !== '-') {
      const pitches = names.split('+').map(pitchFromName)
      notes.push({ beat, beats, pitches, ornament: ornamentsByMark[mark as OrnamentMark] })
    }
    beat += beats
  }
  if (beat !== firstBeat + BEATS_PER_BAR) throw new Error(`"${bar}" does not fill its bar`)
  return notes
}

export function readPart(part: 'guitarra' | 'baixo' | 'cello') {
  const writtenIn = (bar: ScoreBar) => bar[part] ?? `-:${BEATS_PER_BAR}`
  return scoreBars.flatMap((bar, barIndex) => readBar(writtenIn(bar), barIndex * BEATS_PER_BAR))
}
