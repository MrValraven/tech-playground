import type { InstrumentName, PerformedNote, PluckedInstrumentName } from './performedNote'
import { bowedPitchCurve, gemidoCurve } from './pitchCurves'
import { ratioFromCents } from './pitches'

interface VoiceRequest {
  context: BaseAudioContext
  buffer: AudioBuffer
  destination: AudioNode
  note: PerformedNote
  startTime: number
}

const SWELL_POINTS = 64
const SWELL_PEAK_SHARE = 0.44
const SWELL_END_LEVEL = 0.6
const BOW_RELEASE_SECONDS = 0.13
const LEGATO_JOIN_SECONDS = 0.07
const TAIL_TIME_CONSTANTS = 7
const TOUCH_SHARPNESS = -3

const touches: Record<InstrumentName, { softestCutoff: number; loudestCutoff: number }> = {
  guitarra: { softestCutoff: 1600, loudestCutoff: 13000 },
  viola: { softestCutoff: 750, loudestCutoff: 6500 },
  baixo: { softestCutoff: 420, loudestCutoff: 2600 },
  cello: { softestCutoff: 420, loudestCutoff: 2400 },
}

const dampingSeconds: Record<PluckedInstrumentName, number> = { guitarra: 0.075, viola: 0.15, baixo: 0.11 }

function cutoffFor(instrument: InstrumentName, loudness: number) {
  const { softestCutoff, loudestCutoff } = touches[instrument]
  return softestCutoff * (loudestCutoff / softestCutoff) ** Math.min(1, loudness)
}

function openVoice({ context, buffer, destination }: VoiceRequest) {
  const source = context.createBufferSource()
  source.buffer = buffer
  const touch = context.createBiquadFilter()
  touch.type = 'lowpass'
  touch.Q.value = TOUCH_SHARPNESS
  const level = context.createGain()
  source.connect(touch).connect(level).connect(destination)
  source.onended = () => level.disconnect()
  return { source, touch, level }
}

export function playPlucked(request: VoiceRequest, instrument: PluckedInstrumentName) {
  const { note, startTime } = request
  const { source, touch, level } = openVoice(request)
  const damping = dampingSeconds[instrument]
  const soundingSeconds = note.seconds + damping * TAIL_TIME_CONSTANTS
  if (note.swayCents > 0) {
    source.playbackRate.setValueCurveAtTime(gemidoCurve(note, soundingSeconds), startTime, soundingSeconds)
  } else {
    source.playbackRate.value = ratioFromCents(note.tuningCents)
  }
  touch.frequency.value = cutoffFor(instrument, note.loudness)
  level.gain.setValueAtTime(note.loudness, startTime)
  level.gain.setTargetAtTime(0, startTime + note.seconds, damping)
  source.start(startTime)
  source.stop(startTime + soundingSeconds)
}

function swellCurve(loudness: number, isJoined: boolean) {
  const startLevel = isJoined ? SWELL_END_LEVEL : 0
  return Float32Array.from({ length: SWELL_POINTS }, (_, pointIndex) => {
    const progress = pointIndex / (SWELL_POINTS - 1)
    const isRising = progress < SWELL_PEAK_SHARE
    const share = isRising ? progress / SWELL_PEAK_SHARE : (1 - progress) / (1 - SWELL_PEAK_SHARE)
    const floor = isRising ? startLevel : SWELL_END_LEVEL
    return loudness * (floor + (1 - floor) * Math.sin((Math.PI / 2) * share) ** 1.4)
  })
}

export function playBowed(request: VoiceRequest) {
  const { context, note, startTime } = request
  const { source, touch, level } = openVoice(request)
  const isJoined = note.slideFromPitch !== undefined
  const soundingSeconds = note.seconds + BOW_RELEASE_SECONDS * TAIL_TIME_CONSTANTS
  const peakTime = startTime + note.seconds * SWELL_PEAK_SHARE
  const endTime = startTime + note.seconds
  const softCutoff = cutoffFor('cello', note.loudness * SWELL_END_LEVEL)
  source.loop = true
  source.playbackRate.setValueCurveAtTime(bowedPitchCurve(note, soundingSeconds), startTime, soundingSeconds)
  touch.frequency.setValueAtTime(softCutoff, startTime)
  touch.frequency.linearRampToValueAtTime(cutoffFor('cello', note.loudness), peakTime)
  touch.frequency.linearRampToValueAtTime(softCutoff, endTime)
  level.gain.setValueCurveAtTime(swellCurve(note.loudness, isJoined), startTime, note.seconds)
  level.gain.setTargetAtTime(0, endTime, BOW_RELEASE_SECONDS)
  if (isJoined) {
    const join = context.createGain()
    join.gain.setValueAtTime(0, startTime)
    join.gain.linearRampToValueAtTime(1, startTime + LEGATO_JOIN_SECONDS)
    source.disconnect()
    source.connect(join).connect(touch)
  }
  source.start(startTime)
  source.stop(startTime + soundingSeconds)
}
