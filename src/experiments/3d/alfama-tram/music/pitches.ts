const semitonesByLetter = new Map([
  ['C', 0],
  ['D', 2],
  ['E', 4],
  ['F', 5],
  ['G', 7],
  ['A', 9],
  ['B', 11],
])

const B_FLAT_SEMITONE = 10

const naturalSemitones = new Set(semitonesByLetter.values())

export function pitchFromName(name: string) {
  const [, letter = '', sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name) ?? []
  const semitones = semitonesByLetter.get(letter)
  if (semitones === undefined) throw new Error(`"${name}" is not a pitch name`)
  return (Number(octave) + 1) * 12 + semitones + (sharp ? 1 : 0)
}

export function frequencyOfPitch(pitch: number) {
  return 440 * 2 ** ((pitch - 69) / 12)
}

export function ratioFromCents(cents: number) {
  return 2 ** (cents / 1200)
}

export function naturalStepAbove(pitch: number) {
  const isBFlat = pitch % 12 === B_FLAT_SEMITONE
  return naturalSemitones.has((pitch + 1) % 12) && !isBFlat ? pitch + 1 : pitch + 2
}
