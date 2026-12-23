import { createStreetSounds } from './streetSounds'
import type { SectionSpan } from './streetSounds'

export interface StreetSoundsRequest {
  sampleRate: number
  sections: SectionSpan[]
}

addEventListener('message', ({ data: { sampleRate, sections } }: MessageEvent<StreetSoundsRequest>) => {
  const renderSection = createStreetSounds(sampleRate)
  for (const section of sections) {
    const channels = renderSection(section)
    postMessage(channels, { transfer: channels.map(channel => channel.buffer) })
  }
})
