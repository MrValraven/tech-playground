import { renderBowedLoop, renderCelloBody } from './bowedString'
import { createPluckedRenderer } from './instruments'
import type { InstrumentName, PerformedNote } from './performedNote'
import type { Samples } from './pluckedString'
import { renderRoom } from './room'
import { renderSympatheticStrings } from './sympatheticStrings'

export interface RenderedVoice {
  instrument: InstrumentName
  pitch: number
  channels: Samples[]
}

export interface SoundBank {
  sampleRate: number
  voices: RenderedVoice[]
  room: Samples[]
  sympatheticStrings: Samples[]
  celloBody: Samples[]
}

export type NeededNote = Pick<PerformedNote, 'instrument' | 'pitch' | 'seconds'>

const RELEASE_SECONDS = 1.5

export function renderSoundBank(sampleRate: number, notes: readonly NeededNote[]): SoundBank {
  const renderersByInstrument: Record<InstrumentName, (pitch: number, heldSeconds: number) => Samples[]> = {
    guitarra: createPluckedRenderer('guitarra', sampleRate),
    viola: createPluckedRenderer('viola', sampleRate),
    baixo: createPluckedRenderer('baixo', sampleRate),
    cello: pitch => renderBowedLoop(pitch, sampleRate),
  }
  const longestNotes = new Map<string, NeededNote>()
  for (const note of notes) {
    const name = `${note.instrument} ${note.pitch}`
    if (note.seconds > (longestNotes.get(name)?.seconds ?? 0)) longestNotes.set(name, note)
  }
  return {
    sampleRate,
    voices: [...longestNotes.values()].map(({ instrument, pitch, seconds }) => ({
      instrument,
      pitch,
      channels: renderersByInstrument[instrument](pitch, seconds + RELEASE_SECONDS),
    })),
    room: renderRoom(sampleRate),
    sympatheticStrings: renderSympatheticStrings(sampleRate),
    celloBody: renderCelloBody(sampleRate),
  }
}
