import type { InstrumentName } from './performedNote'
import type { Samples } from './pluckedString'
import type { SoundBank } from './soundBank'

interface Placement {
  dryLevel: number
  pan: number
  roomLevel: number
  sympatheticLevel: number
}

const MIX_LEVEL = 1.3
const OUTPUT_LEVEL = 0.56
const WARMTH_DRIVE = 1.3
const WARMTH_CURVE_POINTS = 4097
const WARMTH_HEADROOM = 3

const placements: Record<InstrumentName, Placement> = {
  guitarra: { dryLevel: 0.76, pan: 0.2, roomLevel: 0.52, sympatheticLevel: 0.024 },
  viola: { dryLevel: 0.72, pan: -0.24, roomLevel: 0.38, sympatheticLevel: 0.024 },
  baixo: { dryLevel: 1.1, pan: 0, roomLevel: 0.11, sympatheticLevel: 0.004 },
  cello: { dryLevel: 1.05, pan: -0.08, roomLevel: 0.95, sympatheticLevel: 0.004 },
}

export function bufferFrom(context: BaseAudioContext, channels: Samples[], sampleRate: number) {
  const buffer = context.createBuffer(channels.length, channels[0].length, sampleRate)
  channels.forEach((channel, channelIndex) => buffer.copyToChannel(channel, channelIndex))
  return buffer
}

function createSpace(context: BaseAudioContext, response: Samples[], sampleRate: number) {
  const space = context.createConvolver()
  space.buffer = bufferFrom(context, response, sampleRate)
  return space
}

function createSend(context: BaseAudioContext, source: AudioNode, level: number) {
  const send = context.createGain()
  send.gain.value = level
  return source.connect(send)
}

function createShelf(context: BaseAudioContext, type: 'lowshelf' | 'highshelf', frequency: number, gain: number) {
  const shelf = context.createBiquadFilter()
  shelf.type = type
  shelf.frequency.value = frequency
  shelf.gain.value = gain
  return shelf
}

function createSaturation(context: BaseAudioContext) {
  const saturation = context.createWaveShaper()
  saturation.curve = Float32Array.from({ length: WARMTH_CURVE_POINTS }, (_, pointIndex) => {
    const level = ((pointIndex / (WARMTH_CURVE_POINTS - 1)) * 2 - 1) * WARMTH_HEADROOM
    return Math.tanh(level * WARMTH_DRIVE) / WARMTH_DRIVE
  })
  saturation.oversample = '2x'
  return saturation
}

function createLimiter(context: BaseAudioContext) {
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -4
  limiter.knee.value = 0
  limiter.ratio.value = 20
  limiter.attack.value = 0.002
  limiter.release.value = 0.16
  return limiter
}

export function createMixingDesk(context: BaseAudioContext, bank: SoundBank) {
  const mix = createShelf(context, 'lowshelf', 190, 1.5)
  const output = context.createGain()
  output.gain.value = OUTPUT_LEVEL
  createSend(context, mix.connect(createShelf(context, 'highshelf', 6500, -1.5)), MIX_LEVEL / WARMTH_HEADROOM)
    .connect(createSaturation(context))
    .connect(createLimiter(context))
    .connect(output)

  const room = createSpace(context, bank.room, bank.sampleRate)
  const sympatheticStrings = createSpace(context, bank.sympatheticStrings, bank.sampleRate)
  room.connect(mix)
  sympatheticStrings.connect(mix)

  const createChannel = (instrument: InstrumentName) => {
    const { dryLevel, pan, roomLevel, sympatheticLevel } = placements[instrument]
    const input = context.createGain()
    const panner = context.createStereoPanner()
    panner.pan.value = pan
    createSend(context, input, dryLevel).connect(panner).connect(mix)
    createSend(context, input, roomLevel).connect(room)
    createSend(context, input, sympatheticLevel).connect(sympatheticStrings)
    return input
  }

  const celloBody = createSpace(context, bank.celloBody, bank.sampleRate)
  celloBody.connect(createChannel('cello'))
  const channels: Record<InstrumentName, AudioNode> = {
    guitarra: createChannel('guitarra'),
    viola: createChannel('viola'),
    baixo: createChannel('baixo'),
    cello: celloBody,
  }
  return { output, channels }
}
