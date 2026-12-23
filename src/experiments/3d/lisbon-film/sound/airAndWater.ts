import { randomBetween } from '../../alfama-tram/random'
import { TUNING_INTERVAL, brush, createFilter, createWander, noiseFrom, silence, strike, swell } from './signal'
import type { Samples, SoundRequest } from './signal'

const SHARED_AIR = 0.45
const GUST_PEAK_SHARE = 0.74

export function renderAir({ seconds, sampleRate, random }: SoundRequest): Samples[] {
  const channels = [0, 1].map(() => ({
    samples: silence(seconds, sampleRate),
    body: createFilter(sampleRate, 320),
    floor: createFilter(sampleRate, 150),
    leaves: createFilter(sampleRate, 1900, 0.6),
    openness: createWander(random, 0.45, sampleRate),
    strength: createWander(random, 0.3, sampleRate),
    level: 1,
  }))
  for (let index = 0; index < channels[0].samples.length; index += 1) {
    const shared = noiseFrom(random) * SHARED_AIR
    for (const channel of channels) {
      if (index % TUNING_INTERVAL === 0) {
        channel.body.tune(320 * 2 ** (channel.openness(TUNING_INTERVAL) * 0.6))
        channel.level = 1 + 0.35 * channel.strength(TUNING_INTERVAL)
      }
      const noise = shared + noiseFrom(random) * (1 - SHARED_AIR)
      const air = channel.floor.highpass(channel.body.lowpass(noise)) + channel.leaves.bandpass(noise) * 0.07
      channel.samples[index] = air * channel.level
    }
  }
  return channels.map(channel => channel.samples)
}

function addBubble(target: Samples, startSeconds: number, { sampleRate, random }: SoundRequest) {
  const frequency = randomBetween(random, 320, 880)
  const decaySeconds = randomBetween(random, 0.014, 0.034)
  const level = randomBetween(random, 0.05, 0.22)
  const start = Math.round(startSeconds * sampleRate)
  const end = Math.min(target.length, start + Math.ceil(decaySeconds * 8 * sampleRate))
  let turns = 0
  for (let index = start; index < end; index += 1) {
    const elapsed = (index - start) / sampleRate
    turns += (frequency * (1 + elapsed * 4.5)) / sampleRate
    target[index] += Math.sin(2 * Math.PI * turns) * Math.exp(-elapsed / decaySeconds) * swell(elapsed / 0.004) * level
  }
}

export function renderWater(request: SoundRequest): Samples[] {
  const { seconds, sampleRate, random } = request
  const channels = [silence(seconds, sampleRate), silence(seconds, sampleRate)]
  for (const samples of channels) {
    const body = createFilter(sampleRate, 420, 0.6)
    const strength = createWander(random, 0.7, sampleRate)
    let level = 0.1
    for (let index = 0; index < samples.length; index += 1) {
      if (index % TUNING_INTERVAL === 0) level = 0.1 + 0.05 * strength(TUNING_INTERVAL)
      samples[index] = body.bandpass(noiseFrom(random)) * level
    }
  }
  for (let time = randomBetween(random, 0, 0.8); time < seconds - 1; time += randomBetween(random, 1.1, 2.5)) {
    const side = random()
    channels.forEach((samples, channelIndex) => {
      const nearness = 0.35 + 0.65 * (channelIndex === 0 ? 1 - side : side)
      brush(samples, request, {
        startSeconds: time,
        riseSeconds: 0.42,
        fallSeconds: 1,
        level: 0.32 * nearness,
        frequency: randomBetween(random, 420, 680),
        sharpness: 0.8,
      })
    })
    const nearChannel = channels[side < 0.5 ? 0 : 1]
    const bubbleCount = 2 + Math.floor(random() * 5)
    for (let bubble = 0; bubble < bubbleCount; bubble += 1) addBubble(nearChannel, time + randomBetween(random, 0.2, 1), request)
  }
  return channels
}

export function renderGust({ seconds, sampleRate, random }: SoundRequest): Samples[] {
  const flutter = createWander(random, 5, sampleRate)
  return [0, 1].map(() => {
    const samples = silence(seconds, sampleRate)
    const body = createFilter(sampleRate, 200, 0.8)
    const edge = createFilter(sampleRate, 600, 7)
    const floor = createFilter(sampleRate, 110)
    const turbulence = createWander(random, 4, sampleRate)
    let level = 0
    let edgeLevel = 0
    for (let index = 0; index < samples.length; index += 1) {
      if (index % TUNING_INTERVAL === 0) {
        const progress = index / samples.length
        const force = progress < GUST_PEAK_SHARE ? swell(progress / GUST_PEAK_SHARE) ** 1.6 : swell((1 - progress) / (1 - GUST_PEAK_SHARE))
        const wavering = turbulence(TUNING_INTERVAL) * 0.6 + flutter(TUNING_INTERVAL) * 0.4
        body.tune(190 + 560 * force * (1 + 0.25 * wavering))
        edge.tune(430 + 260 * force + 40 * wavering)
        level = force * (1 + 0.3 * wavering)
        edgeLevel = force * force * 0.16
      }
      const noise = noiseFrom(random)
      samples[index] = floor.highpass(body.lowpass(noise)) * level + edge.bandpass(noise) * edgeLevel
    }
    return samples
  })
}

export function renderPegSnap(request: SoundRequest): Samples[] {
  const { seconds, sampleRate, random } = request
  const samples = silence(seconds, sampleRate)
  strike(samples, 0, sampleRate, 0.0009, [
    { frequency: 1180, level: 1, decaySeconds: 0.011 },
    { frequency: 2130, level: 0.62, decaySeconds: 0.007 },
    { frequency: 3350, level: 0.3, decaySeconds: 0.004 },
    { frequency: 410, level: 0.5, decaySeconds: 0.013 },
  ])
  strike(samples, 0.043, sampleRate, 0.0012, [
    { frequency: 1420, level: 0.28, decaySeconds: 0.009 },
    { frequency: 2560, level: 0.13, decaySeconds: 0.005 },
  ])
  strike(samples, 0.002, sampleRate, 0.002, [{ frequency: randomBetween(random, 290, 310), level: 0.12, decaySeconds: 0.06 }])
  return [samples]
}
