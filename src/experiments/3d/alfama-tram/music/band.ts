import { bufferFrom, createMixingDesk } from './mixingDesk'
import { playBowed, playPlucked } from './noteVoices'
import type { InstrumentName, PerformedNote } from './performedNote'
import type { SoundBank } from './soundBank'

export interface Band {
  output: AudioNode
  play: (note: PerformedNote, startTime: number) => void
}

export function createBand(context: BaseAudioContext, bank: SoundBank): Band {
  const { output, channels } = createMixingDesk(context, bank)
  const buffers: Record<InstrumentName, Map<number, AudioBuffer>> = {
    guitarra: new Map(),
    viola: new Map(),
    baixo: new Map(),
    cello: new Map(),
  }

  const bufferFor = (instrument: InstrumentName, pitch: number) => {
    const readyBuffer = buffers[instrument].get(pitch)
    if (readyBuffer) return readyBuffer
    const voice = bank.voices.find(candidate => candidate.instrument === instrument && candidate.pitch === pitch)
    if (!voice) throw new Error(`The ${instrument} has no rendered sound for pitch ${pitch}`)
    const buffer = bufferFrom(context, voice.channels, bank.sampleRate)
    buffers[instrument].set(pitch, buffer)
    return buffer
  }

  const play = (note: PerformedNote, startTime: number) => {
    const { instrument, pitch } = note
    const request = {
      context,
      buffer: bufferFor(instrument, pitch),
      destination: channels[instrument],
      note,
      startTime,
    }
    if (instrument === 'cello') playBowed(request)
    else playPlucked(request, instrument)
  }

  return { output, play }
}
