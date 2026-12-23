export type Samples = Float32Array<ArrayBuffer>

export interface PluckedString {
  frequency: number
  sampleRate: number
  seconds: number
  decaySeconds: number
  trebleFrequency: number
  trebleDecaySeconds: number
  stiffness: number
}

const FADE_SECONDS = 0.35
const SHORTEST_TUNING_DELAY = 0.3
const STIFFNESS_STAGES = 2

function gainPerPeriod(period: number, decaySamples: number) {
  return 10 ** ((-3 * period) / decaySamples)
}

function solveTrebleLoss(string: PluckedString, period: number, loopGain: number) {
  const trebleGain = gainPerPeriod(period, string.trebleDecaySeconds * string.sampleRate) / loopGain
  const trebleAngle = (2 * Math.PI * string.trebleFrequency) / string.sampleRate
  const product = Math.max(0, Math.min(0.25, (1 - trebleGain ** 2) / (2 * (1 - Math.cos(trebleAngle)))))
  return (1 - Math.sqrt(1 - 4 * product)) / 2
}

function allpassDelay(coefficient: number, angle: number) {
  return 1 - (2 * Math.atan2(coefficient * Math.sin(angle), 1 + coefficient * Math.cos(angle))) / angle
}

function tuneLoop(period: number, trebleLoss: number, stiffness: number) {
  const angle = (2 * Math.PI) / period
  const lossDelay = Math.atan2(trebleLoss * Math.sin(angle), 1 - trebleLoss + trebleLoss * Math.cos(angle)) / angle
  const lineDelay = period - lossDelay - STIFFNESS_STAGES * allpassDelay(-stiffness, angle)
  const lineLength = Math.floor(lineDelay - SHORTEST_TUNING_DELAY)
  const tuningDelay = lineDelay - lineLength
  const tuning = Math.sin(((1 - tuningDelay) * angle) / 2) / Math.sin(((1 + tuningDelay) * angle) / 2)
  return { lineLength, tuning }
}

export function renderPluckedString(string: PluckedString, excitation: Float64Array): Samples {
  const { frequency, sampleRate, seconds, decaySeconds, stiffness } = string
  const period = sampleRate / frequency
  const loopGain = gainPerPeriod(period, decaySeconds * sampleRate)
  const trebleLoss = solveTrebleLoss(string, period, loopGain)
  const { lineLength, tuning } = tuneLoop(period, trebleLoss, stiffness)
  const line = new Float64Array(lineLength)
  const samples = new Float32Array(Math.ceil(seconds * sampleRate))
  const fadeSamples = Math.min(samples.length, FADE_SECONDS * sampleRate)
  let position = 0
  let previousRead = 0
  let previousDamped = 0
  let previousBent = 0
  let previousStiff = 0
  let previousTuned = 0
  for (let index = 0; index < samples.length; index += 1) {
    const read = line[position]
    const damped = loopGain * ((1 - trebleLoss) * read + trebleLoss * previousRead)
    const bent = previousDamped - stiffness * (damped - previousBent)
    const stiff = previousBent - stiffness * (bent - previousStiff)
    const tuned = previousStiff + tuning * (stiff - previousTuned)
    const struck = tuned + (index < excitation.length ? excitation[index] : 0)
    line[position] = struck
    previousRead = read
    previousDamped = damped
    previousBent = bent
    previousStiff = stiff
    previousTuned = tuned
    position = position + 1 === lineLength ? 0 : position + 1
    samples[index] = struck * Math.min(1, (samples.length - 1 - index) / fadeSamples)
  }
  return samples
}
