import { randomBetween } from '../../alfama-tram/random'
import { silence, swell } from './signal'
import type { Samples, SoundRequest } from './signal'

const GULL_HARMONICS = 7
const GULL_THROAT_FREQUENCY = 2300
const CRICKET_COUNT = 6
const CRICKET_PULSE_SECONDS = 0.017
const CRICKET_PULSE_GAP = 0.031

function addCry(target: Samples, startSeconds: number, crySeconds: number, pitch: number, level: number, request: SoundRequest) {
  const { sampleRate, random } = request
  const start = Math.round(startSeconds * sampleRate)
  const end = Math.min(target.length, start + Math.ceil(crySeconds * sampleRate))
  const tremble = randomBetween(random, 24, 31)
  const throats = Array.from({ length: GULL_HARMONICS }, () => 0)
  let turns = 0
  for (let index = start; index < end; index += 1) {
    const elapsed = (index - start) / sampleRate
    const progress = elapsed / crySeconds
    const rise = swell(progress / 0.22)
    const fall = swell((progress - 0.3) / 0.7)
    const frequency = pitch * (0.72 + 0.36 * rise - 0.3 * fall)
    turns += frequency / sampleRate
    if ((index - start) % 32 === 0) {
      throats.forEach((_, position) => {
        const distance = Math.log2(((position + 1) * frequency) / GULL_THROAT_FREQUENCY)
        throats[position] = Math.exp(-1.2 * distance * distance)
      })
    }
    let voice = 0
    for (let harmonic = 1; harmonic <= GULL_HARMONICS; harmonic += 1) {
      voice += Math.sin(2 * Math.PI * turns * harmonic) * throats[harmonic - 1]
    }
    const roughness = 1 - 0.16 * (1 + Math.sin(2 * Math.PI * tremble * elapsed))
    target[index] += voice * roughness * swell(progress / 0.16) * swell((1 - progress) / 0.55) * level
  }
}

export function renderGull(request: SoundRequest): Samples[] {
  const { seconds, sampleRate, random } = request
  const samples = silence(seconds, sampleRate)
  const pitch = randomBetween(random, 880, 1060)
  const cryCount = 2 + Math.floor(random() * 2)
  let time = 0
  for (let cry = 0; cry < cryCount; cry += 1) {
    const crySeconds = randomBetween(random, 0.34, 0.52) * (cry === 0 ? 1.25 : 1)
    addCry(samples, time, crySeconds, pitch * (1 - cry * 0.035), 1 - cry * 0.22, request)
    time += crySeconds + randomBetween(random, 0.09, 0.2)
  }
  return [samples]
}

export function renderCrickets({ seconds, sampleRate, random }: SoundRequest): Samples[] {
  const channels = [silence(seconds, sampleRate), silence(seconds, sampleRate)]
  for (let cricket = 0; cricket < CRICKET_COUNT; cricket += 1) {
    const frequency = randomBetween(random, 3650, 4450)
    const level = randomBetween(random, 0.25, 1)
    const side = random()
    const chirpGap = randomBetween(random, 0.42, 0.68)
    const pulseCount = 3 + Math.floor(random() * 2)
    for (let time = random(); time < seconds; time += chirpGap * randomBetween(random, 0.94, 1.08)) {
      if (random() < 0.12) time += randomBetween(random, 0.6, 2)
      const chirpLevel = level * randomBetween(random, 0.7, 1)
      for (let pulse = 0; pulse < pulseCount; pulse += 1) {
        const start = Math.round((time + pulse * CRICKET_PULSE_GAP) * sampleRate)
        const end = Math.min(channels[0].length, start + Math.round(CRICKET_PULSE_SECONDS * sampleRate))
        for (let index = start; index < end; index += 1) {
          const elapsed = (index - start) / sampleRate
          const envelope = Math.sin((Math.PI * elapsed) / CRICKET_PULSE_SECONDS) ** 2
          const tone = Math.sin(2 * Math.PI * frequency * elapsed) * envelope * chirpLevel * (0.6 + 0.2 * pulse)
          channels[0][index] += tone * Math.cos((side * Math.PI) / 2)
          channels[1][index] += tone * Math.sin((side * Math.PI) / 2)
        }
      }
    }
  }
  return channels
}
