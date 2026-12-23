import { createRandom } from '../random'
import { renderBody } from './bodyResonance'
import type { PluckedInstrumentName } from './performedNote'
import { frequencyOfPitch } from './pitches'
import { renderPluck, renderScrape } from './pluckExcitation'
import { pluckedInstruments } from './pluckedInstruments'
import { renderPluckedString } from './pluckedString'
import type { Samples } from './pluckedString'

const LOUDNESS_WINDOW_SECONDS = 0.3
const TARGET_LEVEL = 0.2

function balance(channels: Samples[], sampleRate: number) {
  const windowLength = Math.round(LOUDNESS_WINDOW_SECONDS * sampleRate)
  let energy = 0
  for (const channel of channels) {
    for (let index = 0; index < windowLength; index += 1) energy += channel[index] ** 2
  }
  const scale = TARGET_LEVEL / Math.sqrt(energy / (windowLength * channels.length))
  for (const channel of channels) {
    for (let index = 0; index < channel.length; index += 1) channel[index] *= scale
  }
  return channels
}

export function createPluckedRenderer(name: PluckedInstrumentName, sampleRate: number) {
  const { body, pluck, stiffness, trebleFrequency, layersFor } = pluckedInstruments[name]
  const random = createRandom(body.denseModeCount)
  const bodyResponse = renderBody(body, sampleRate, random)
  const scrape = renderScrape(pluck, bodyResponse, sampleRate, random)

  return (pitch: number, heldSeconds: number) => {
    const layers = layersFor(pitch, frequencyOfPitch(pitch))
    const longestDecay = Math.max(...layers.map(layer => layer.decaySeconds))
    const seconds = Math.min(heldSeconds, longestDecay)
    const channels = layers[0].gains.map((): Samples => new Float32Array(Math.ceil(seconds * sampleRate)))
    for (const { pitchRatio, decaySeconds, trebleDecaySeconds, gains } of layers) {
      const frequency = frequencyOfPitch(pitch) * pitchRatio
      const excitation = renderPluck(pluck, bodyResponse, scrape, sampleRate / frequency)
      const string = {
        frequency,
        sampleRate,
        seconds: Math.min(seconds, decaySeconds),
        decaySeconds,
        trebleFrequency,
        trebleDecaySeconds,
        stiffness,
      }
      const samples = renderPluckedString(string, excitation)
      channels.forEach((channel, channelIndex) => {
        const gain = gains[channelIndex]
        for (let index = 0; index < samples.length; index += 1) channel[index] += samples[index] * gain
      })
    }
    return balance(channels, sampleRate)
  }
}
