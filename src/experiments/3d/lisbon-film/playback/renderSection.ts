import { createBand } from '../../alfama-tram/music/band'
import { bufferFrom } from '../../alfama-tram/music/mixingDesk'
import type { PerformedNote } from '../../alfama-tram/music/performedNote'
import type { SoundBank } from '../../alfama-tram/music/soundBank'
import { FILM_SECONDS, MUSIC_STARTS } from '../screenplay/timing'
import type { Samples } from '../sound/signal'
import type { SectionSpan } from '../sound/streetSounds'

export const SAMPLE_RATE = 48000

const RUN_UP_SAMPLES = 8 * SAMPLE_RATE
const CLOSING_FADE_SECONDS = 0.4

export interface SectionIngredients {
  bank: SoundBank
  notes: readonly PerformedNote[]
  streetSounds: Samples[]
}

const nextTask = () => new Promise<void>(resolve => setTimeout(resolve, 0))

function withoutRunUp(rendered: AudioBuffer, runUp: number) {
  if (runUp === 0) return rendered
  const { numberOfChannels, sampleRate, length } = rendered
  const section = new AudioBuffer({ numberOfChannels, sampleRate, length: length - runUp })
  for (let channel = 0; channel < numberOfChannels; channel += 1) {
    section.copyToChannel(rendered.getChannelData(channel).subarray(runUp), channel)
  }
  return section
}

export async function renderSection({ startSample, endSample }: SectionSpan, { bank, notes, streetSounds }: SectionIngredients) {
  const runUp = Math.min(startSample, RUN_UP_SAMPLES)
  const beginsAt = (startSample - runUp) / SAMPLE_RATE
  const endsAt = endSample / SAMPLE_RATE
  const context = new OfflineAudioContext(2, endSample - startSample + runUp, SAMPLE_RATE)
  const mix = context.createGain()
  mix.connect(context.destination)
  if (endsAt === FILM_SECONDS) {
    mix.gain.setValueAtTime(1, endsAt - beginsAt - CLOSING_FADE_SECONDS)
    mix.gain.linearRampToValueAtTime(0, endsAt - beginsAt)
  }

  const street = context.createBufferSource()
  street.buffer = bufferFrom(context, streetSounds, SAMPLE_RATE)
  street.connect(mix)
  street.start(runUp / SAMPLE_RATE)
  await nextTask()

  const band = createBand(context, bank)
  band.output.connect(mix)
  await nextTask()

  for (const note of notes) {
    const time = MUSIC_STARTS + note.time
    if (time >= beginsAt && time < endsAt) band.play(note, time - beginsAt)
  }
  return withoutRunUp(await context.startRendering(), runUp)
}
