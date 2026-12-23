import { createRandom, randomBetween } from '../random'
import { addDecayingPartial } from './bodyResonance'
import { frequencyOfPitch, pitchFromName } from './pitches'
import type { Samples } from './pluckedString'

const RESONANCE_SECONDS = 2.6
const ONSET_SECONDS = 0.03
const CLOSING_FADE_SHARE = 0.25
const FUNDAMENTAL_TIME_CONSTANT = 0.5
const PARTIALS_PER_STRING = 5
const STRING_SEED = 6

const openStrings = ['E2', 'A2', 'D3', 'G3', 'A3', 'B3', 'D4', 'E4', 'A4', 'B4', 'E5'].map(pitchFromName)

export function renderSympatheticStrings(sampleRate: number): Samples[] {
  const random = createRandom(STRING_SEED)
  const channels = [0, 1].map((): Samples => new Float32Array(Math.round(RESONANCE_SECONDS * sampleRate)))
  for (const pitch of openStrings) {
    const position = randomBetween(random, 0.3, 0.7)
    for (let harmonic = 1; harmonic <= PARTIALS_PER_STRING; harmonic += 1) {
      const decaySamples = FUNDAMENTAL_TIME_CONSTANT * harmonic ** -0.6 * sampleRate
      const angle = (2 * Math.PI * frequencyOfPitch(pitch) * harmonic) / sampleRate
      channels.forEach((channel, channelIndex) => {
        const side = channelIndex === 0 ? 1 - position : position
        const phase = randomBetween(random, 0, 2 * Math.PI)
        addDecayingPartial(channel, { angle, amplitude: side / harmonic, decaySamples, phase })
      })
    }
  }
  const onsetSamples = ONSET_SECONDS * sampleRate
  return channels.map(channel =>
    channel.map((sample, index) => {
      const closing = (channel.length - 1 - index) / (channel.length * CLOSING_FADE_SHARE)
      return sample * Math.min(1, index / onsetSamples, closing)
    }),
  )
}
