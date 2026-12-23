import { createRandom } from '../../alfama-tram/random'
import { cues } from './cues'
import type { Cue, Place } from './cues'
import { placeSound } from './placeSound'
import type { PlacedSound } from './placeSound'
import type { Samples } from './signal'
import { lastingSounds, momentarySounds } from './soundKinds'
import { createStreetRoom } from './streetRoom'

export interface SectionSpan {
  startSample: number
  endSample: number
}

interface PlannedSound {
  startSeconds: number
  render: (sampleRate: number) => PlacedSound
}

const STREET_SEED = 2806

const placeBetween = (from: Place, to: Place, progress: number): Place => ({
  side: from.side + (to.side - from.side) * progress,
  distance: from.distance + (to.distance - from.distance) * progress,
})

function planCue(cue: Cue, cueIndex: number): PlannedSound[] {
  const seed = STREET_SEED + cueIndex * 97
  const { place, movesTo = place } = cue
  if ('from' in cue) {
    const seconds = cue.to - cue.from
    return [
      {
        startSeconds: cue.from,
        render: sampleRate =>
          placeSound(lastingSounds[cue.kind]({ seconds, sampleRate, random: createRandom(seed) }), cue, cue.from, place, movesTo, sampleRate),
      },
    ]
  }
  const { render, seconds } = momentarySounds[cue.kind]
  return cue.times.map((time, timeIndex) => {
    const here = placeBetween(place, movesTo, cue.times.length > 1 ? timeIndex / (cue.times.length - 1) : 0)
    const next = cue.times.length > 1 ? here : movesTo
    return {
      startSeconds: time,
      render: sampleRate =>
        placeSound(render({ seconds, sampleRate, random: createRandom(seed + timeIndex) }), cue, time, here, next, sampleRate),
    }
  })
}

function addOverlap(target: Samples, source: Samples, sourceStart: number, { startSample, endSample }: SectionSpan) {
  const from = Math.max(startSample, sourceStart)
  const to = Math.min(endSample, sourceStart + source.length)
  for (let sample = from; sample < to; sample += 1) target[sample - startSample] += source[sample - sourceStart]
}

export function createStreetSounds(sampleRate: number) {
  const waiting = cues.flatMap(planCue).sort((earlier, later) => earlier.startSeconds - later.startSeconds)
  const addRoom = createStreetRoom(sampleRate)
  let sounding: PlacedSound[] = []

  return (span: SectionSpan): Samples[] => {
    while (waiting.length > 0 && waiting[0].startSeconds * sampleRate < span.endSample + 1) {
      const planned = waiting.shift()
      if (planned) sounding.push(planned.render(sampleRate))
    }
    const length = span.endSample - span.startSample
    const channels = [new Float32Array(length), new Float32Array(length)]
    const send = new Float32Array(length)
    for (const sound of sounding) {
      sound.channels.forEach((samples, channelIndex) => addOverlap(channels[channelIndex], samples, sound.startSample, span))
      addOverlap(send, sound.send, sound.startSample, span)
    }
    addRoom(send, channels)
    sounding = sounding.filter(sound => sound.startSample + sound.send.length > span.endSample)
    return channels
  }
}
