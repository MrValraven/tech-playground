import type { RandomSource } from '../random'

export interface Pluck {
  position: number
  softness: number
  scrapeLevel: number
  scrapeSeconds: number
}

const SCRAPE_TIME_CONSTANTS = 5

function runningTotalReader(samples: Float64Array) {
  const totals = new Float64Array(samples.length + 1)
  for (let index = 0; index < samples.length; index += 1) totals[index + 1] = totals[index] + samples[index]
  return (position: number) => {
    if (position <= 0) return 0
    if (position >= samples.length) return totals[samples.length]
    const before = Math.floor(position)
    return totals[before] + (totals[before + 1] - totals[before]) * (position - before)
  }
}

function soften(samples: Float64Array, softness: number) {
  for (let pass = 0; pass < 2; pass += 1) {
    let smoothed = 0
    for (let index = 0; index < samples.length; index += 1) {
      smoothed += (samples[index] - smoothed) * (1 - softness)
      samples[index] = smoothed
    }
  }
}

export function renderScrape(pluck: Pluck, body: Float64Array, sampleRate: number, random: RandomSource) {
  const scrapeSamples = pluck.scrapeSeconds * sampleRate
  const burstLength = Math.ceil(scrapeSamples * SCRAPE_TIME_CONSTANTS)
  const scrape = new Float64Array(body.length + burstLength)
  let previousNoise = 0
  for (let burstIndex = 0; burstIndex < burstLength; burstIndex += 1) {
    const noise = random() * 2 - 1
    const amplitude = (noise - previousNoise) * pluck.scrapeLevel * Math.exp(-burstIndex / scrapeSamples)
    previousNoise = noise
    for (let index = 0; index < body.length; index += 1) scrape[burstIndex + index] += amplitude * body[index]
  }
  return scrape
}

export function renderPluck(pluck: Pluck, body: Float64Array, scrape: Float64Array, period: number) {
  const excitation = new Float64Array(Math.max(scrape.length, body.length + Math.ceil(period) + 1))
  const totalUntil = runningTotalReader(body)
  for (let index = 0; index < excitation.length; index += 1) {
    const now = totalUntil(index + 1)
    const atRelease = totalUntil(index + 1 - pluck.position * period)
    const atPeriodStart = totalUntil(index + 1 - period)
    excitation[index] = (1 - pluck.position) * (now - atRelease) - pluck.position * (atRelease - atPeriodStart)
  }
  soften(excitation, pluck.softness)
  for (let index = 0; index < scrape.length; index += 1) excitation[index] += scrape[index]
  return excitation
}
