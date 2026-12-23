import { performPass } from '../../alfama-tram/music/performance'
import { prepareSoundBank } from '../../alfama-tram/music/prepareSoundBank'
import { FILM_SECONDS } from '../screenplay/timing'
import { prepareStreetSounds } from '../sound/prepareStreetSounds'
import type { SectionSpan } from '../sound/streetSounds'
import { SAMPLE_RATE, renderSection } from './renderSection'
import { webAudioIsMissing } from './soundProblem'

export interface SoundtrackSection extends SectionSpan {
  buffer: AudioBuffer | null
}

interface SoundtrackListener {
  onSectionReady: () => void
  onFailure: (cause: unknown) => void
}

const SECTION_ENDS = [8, 20, 32, 44, 56, 68, 80, 92, 104, 116, 126, FILM_SECONDS]
const SECTIONS_AT_ONCE = 4
const LEAD_SECONDS = 2

export function prepareSoundtrack({ onSectionReady, onFailure }: SoundtrackListener) {
  const visit = new AbortController()
  const sections: SoundtrackSection[] = SECTION_ENDS.map((end, index) => ({
    startSample: (SECTION_ENDS[index - 1] ?? 0) * SAMPLE_RATE,
    endSample: end * SAMPLE_RATE,
    buffer: null,
  }))
  let wantedSample = 0
  let failure: { cause: unknown } | null = null

  const renderEverySection = async () => {
    if (typeof OfflineAudioContext === 'undefined') throw webAudioIsMissing()
    const spans = sections.map(({ startSample, endSample }) => ({ startSample, endSample }))
    const streetSounds = prepareStreetSounds(SAMPLE_RATE, spans, visit.signal)
    const bank = await prepareSoundBank(SAMPLE_RATE, visit.signal)
    const notes = performPass(0)
    const pending = [...sections]

    const renderPending = async () => {
      while (pending.length > 0 && !visit.signal.aborted) {
        const wantedIndex = pending.findIndex(({ endSample }) => endSample > wantedSample)
        const [section] = pending.splice(Math.max(0, wantedIndex), 1)
        const ingredients = { bank, notes, streetSounds: await streetSounds[sections.indexOf(section)] }
        const buffer = await renderSection(section, ingredients)
        if (visit.signal.aborted) return
        section.buffer = buffer
        onSectionReady()
      }
    }
    await Promise.all(Array.from({ length: SECTIONS_AT_ONCE }, renderPending))
  }

  renderEverySection().catch(cause => {
    if (visit.signal.aborted) return
    failure = { cause }
    visit.abort()
    onFailure(cause)
  })

  return {
    sections,
    getFailure: () => failure,
    hasLead(filmTime: number) {
      const first = filmTime * SAMPLE_RATE
      const last = Math.min(FILM_SECONDS, filmTime + LEAD_SECONDS) * SAMPLE_RATE
      return sections.every(({ startSample, endSample, buffer }) => buffer || endSample <= first || startSample >= last)
    },
    want(filmTime: number) {
      wantedSample = filmTime * SAMPLE_RATE
    },
    release() {
      visit.abort()
      for (const section of sections) section.buffer = null
    },
  }
}

export type Soundtrack = ReturnType<typeof prepareSoundtrack>
