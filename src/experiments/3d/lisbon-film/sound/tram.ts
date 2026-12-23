import { randomBetween } from '../../alfama-tram/random'
import { TUNING_INTERVAL, createFilter, createWander, noiseFrom, silence, strike } from './signal'
import type { Samples, SoundRequest } from './signal'

const BELL_PITCH = 1318.5
const SECOND_STRIKE_SECONDS = 0.27
const MOTOR_FREQUENCY = 98
const METRES_PER_RAIL = 9
const AXLE_METRES = 1.35

const bellPartials = [
  { ratio: 1, level: 1, decaySeconds: 0.75 },
  { ratio: 1.0021, level: 0.55, decaySeconds: 0.68 },
  { ratio: 0.5, level: 0.16, decaySeconds: 0.5 },
  { ratio: 2.01, level: 0.3, decaySeconds: 0.4 },
  { ratio: 2.76, level: 0.26, decaySeconds: 0.27 },
  { ratio: 4.07, level: 0.1, decaySeconds: 0.13 },
  { ratio: 5.4, level: 0.05, decaySeconds: 0.07 },
]

const wheelTones = [
  { frequency: 292, level: 1.1 },
  { frequency: 471, level: 0.8 },
  { frequency: 748, level: 0.42 },
]

function strikeBell(target: Samples, startSeconds: number, level: number, sampleRate: number) {
  strike(
    target,
    startSeconds,
    sampleRate,
    0.0022,
    bellPartials.map(({ ratio, level: share, decaySeconds }) => ({ frequency: BELL_PITCH * ratio, level: share * level, decaySeconds })),
  )
}

export function renderTramBell({ seconds, sampleRate }: SoundRequest): Samples[] {
  const samples = silence(seconds, sampleRate)
  strikeBell(samples, 0, 1, sampleRate)
  strikeBell(samples, SECOND_STRIKE_SECONDS, 0.72, sampleRate)
  return [samples]
}

export function renderFarBell({ seconds, sampleRate }: SoundRequest): Samples[] {
  const samples = silence(seconds, sampleRate)
  strikeBell(samples, 0, 1, sampleRate)
  return [samples]
}

function addRailJoints(target: Samples, metresPerSecond: number, { seconds, sampleRate, random }: SoundRequest) {
  const gap = METRES_PER_RAIL / metresPerSecond
  for (let time = gap * 0.4; time < seconds; time += gap * randomBetween(random, 0.96, 1.04)) {
    for (const axle of [0, 1]) {
      const level = randomBetween(random, 0.7, 1) * (1 - axle * 0.25)
      strike(target, time + (axle * AXLE_METRES) / metresPerSecond, sampleRate, 0.006, [
        { frequency: 92, level: 0.85 * level, decaySeconds: 0.06 },
        { frequency: 205, level: 0.4 * level, decaySeconds: 0.04 },
        { frequency: 390, level: 0.16 * level, decaySeconds: 0.025 },
      ])
    }
  }
}

function renderRolling(request: SoundRequest, firstSpeed: number, lastSpeed: number): Samples[] {
  const { seconds, sampleRate, random } = request
  const samples = silence(seconds, sampleRate)
  const rumble = createFilter(sampleRate, 150)
  const floor = createFilter(sampleRate, 62)
  const wheels = wheelTones.map(({ frequency, level }) => ({ level, tone: createFilter(sampleRate, frequency, 5) }))
  const strain = createWander(random, 1.3, sampleRate)
  const roughness = createWander(random, 7, sampleRate)
  let speed = firstSpeed
  let motorTurns = 0
  let motorFrequency = MOTOR_FREQUENCY
  let wheelLevel = 1
  for (let index = 0; index < samples.length; index += 1) {
    if (index % TUNING_INTERVAL === 0) {
      speed = firstSpeed + ((lastSpeed - firstSpeed) * index) / samples.length
      motorFrequency = MOTOR_FREQUENCY * speed * (1 + 0.012 * strain(TUNING_INTERVAL))
      wheelLevel = speed * (1 + 0.3 * roughness(TUNING_INTERVAL))
    }
    motorTurns += motorFrequency / sampleRate
    const noise = noiseFrom(random)
    const angle = 2 * Math.PI * motorTurns
    const motor = Math.sin(angle) + 0.5 * Math.sin(2 * angle + 0.4) + 0.2 * Math.sin(3 * angle) + 0.13 * Math.sin(5 * angle) + 0.03 * Math.sin(11 * angle)
    let wheelSound = 0
    for (const { level, tone } of wheels) wheelSound += tone.bandpass(noise) * level
    samples[index] = floor.highpass(rumble.lowpass(noise)) * 0.85 * wheelLevel + wheelSound * wheelLevel + motor * 0.075 * speed
  }
  addRailJoints(samples, 4.6 * lastSpeed, request)
  return [samples]
}

export const renderTramClimbing = (request: SoundRequest) => renderRolling(request, 0.82, 0.94)

export const renderTramLeaving = (request: SoundRequest) => renderRolling(request, 0.94, 1.12)
