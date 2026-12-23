import type { Cue, Place } from './cues'
import { TUNING_INTERVAL, createFilter, swell } from './signal'
import type { Samples } from './signal'

export interface PlacedSound {
  startSample: number
  channels: Samples[]
  send: Samples
}

const NEAREST_CUTOFF = 13000
const FARTHEST_CUTOFF = 850
const LOUDNESS_WINDOW_SECONDS = 0.05
const EDGE_SECONDS = 0.004

const cutoffAt = (distance: number) => NEAREST_CUTOFF * (FARTHEST_CUTOFF / NEAREST_CUTOFF) ** distance

const between = (start: number, end: number, progress: number) => start + (end - start) * progress

function shapeEdges(samples: Samples, fadeIn: number, fadeOut: number) {
  for (let index = 0; index < samples.length; index += 1) {
    const rising = index / fadeIn
    const falling = (samples.length - 1 - index) / fadeOut
    if (rising < 1 || falling < 1) samples[index] *= swell(rising) * swell(falling)
  }
}

function muffle(samples: Samples, from: Place, to: Place, sampleRate: number) {
  const air = createFilter(sampleRate, cutoffAt(from.distance))
  for (let index = 0; index < samples.length; index += 1) {
    if (index % TUNING_INTERVAL === 0) air.tune(cutoffAt(between(from.distance, to.distance, index / samples.length)))
    samples[index] = air.lowpass(samples[index])
  }
}

function loudestWindow(channels: readonly Samples[], sampleRate: number) {
  const windowLength = Math.round(LOUDNESS_WINDOW_SECONDS * sampleRate)
  let loudest = 0
  for (let start = 0; start < channels[0].length; start += windowLength) {
    const end = Math.min(channels[0].length, start + windowLength)
    let energy = 0
    for (const samples of channels) for (let index = start; index < end; index += 1) energy += samples[index] ** 2
    loudest = Math.max(loudest, energy / (windowLength * channels.length))
  }
  return Math.sqrt(loudest)
}

export function placeSound(rendered: Samples[], cue: Cue, startSeconds: number, from: Place, to: Place, sampleRate: number): PlacedSound {
  const isLasting = 'from' in cue
  for (const samples of rendered) {
    shapeEdges(samples, (isLasting ? cue.fadeIn : EDGE_SECONDS / 8) * sampleRate, (isLasting ? cue.fadeOut : EDGE_SECONDS) * sampleRate)
    muffle(samples, from, to, sampleRate)
    shapeEdges(samples, 1, EDGE_SECONDS * sampleRate)
  }
  const loudness = 10 ** (cue.level / 20) / Math.max(1e-6, loudestWindow(rendered, sampleRate))
  const isWide = rendered.length > 1
  const left = rendered[0]
  const right = isWide ? rendered[1] : new Float32Array(left.length)
  const send = new Float32Array(left.length)
  for (let index = 0; index < left.length; index += 1) {
    const progress = index / left.length
    const angle = ((between(from.side, to.side, progress) + 1) * Math.PI) / 4
    const roomShare = 0.1 + 0.5 * between(from.distance, to.distance, progress)
    const leftSample = left[index] * loudness
    const rightSample = isWide ? right[index] * loudness : leftSample
    send[index] = (isWide ? (leftSample + rightSample) * Math.SQRT1_2 : leftSample) * roomShare
    left[index] = leftSample * Math.cos(angle) * Math.SQRT2
    right[index] = rightSample * Math.sin(angle) * Math.SQRT2
  }
  return { startSample: Math.round(startSeconds * sampleRate), channels: [left, right], send }
}
