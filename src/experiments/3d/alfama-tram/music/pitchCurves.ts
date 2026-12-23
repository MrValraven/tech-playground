import type { PerformedNote } from './performedNote'
import { ratioFromCents } from './pitches'

const POINTS_PER_SECOND = 90
const GLIDE_SECONDS = 0.12

interface SwayShape {
  slowestCycles: number
  fastestCycles: number
  quickeningSeconds: number
  depthAt: (elapsed: number) => number
}

const smoothStep = (share: number) => {
  const clamped = Math.min(1, Math.max(0, share))
  return clamped * clamped * (3 - 2 * clamped)
}

const gemido: SwayShape = {
  slowestCycles: 4.5,
  fastestCycles: 5.7,
  quickeningSeconds: 1.4,
  depthAt: elapsed => smoothStep((elapsed - 0.09) / 0.32) * Math.exp(-Math.max(0, elapsed - 0.6) / 1.5),
}

const bowVibrato: SwayShape = {
  slowestCycles: 4.7,
  fastestCycles: 5.5,
  quickeningSeconds: 2,
  depthAt: elapsed => smoothStep((elapsed - 0.4) / 1.3),
}

function renderCurve(seconds: number, sway: SwayShape, centsAt: (elapsed: number, wave: number) => number) {
  const pointCount = Math.max(2, Math.ceil(seconds * POINTS_PER_SECOND))
  const secondsPerPoint = seconds / (pointCount - 1)
  let turns = 0
  return Float32Array.from({ length: pointCount }, (_, pointIndex) => {
    const elapsed = pointIndex * secondsPerPoint
    const quickening = Math.min(1, elapsed / sway.quickeningSeconds)
    const cents = centsAt(elapsed, sway.depthAt(elapsed) * Math.sin(2 * Math.PI * turns))
    turns += (sway.slowestCycles + (sway.fastestCycles - sway.slowestCycles) * quickening) * secondsPerPoint
    return ratioFromCents(cents)
  })
}

export function gemidoCurve({ tuningCents, swayCents }: PerformedNote, seconds: number) {
  return renderCurve(seconds, gemido, (_, wave) => tuningCents + swayCents * wave)
}

export function bowedPitchCurve(note: PerformedNote, seconds: number) {
  const { pitch, slideFromPitch = pitch, tuningCents, swayCents } = note
  const slideCents = (slideFromPitch - pitch) * 100
  return renderCurve(
    seconds,
    bowVibrato,
    (elapsed, wave) => tuningCents + swayCents * wave + slideCents * (1 - smoothStep(elapsed / GLIDE_SECONDS)),
  )
}
