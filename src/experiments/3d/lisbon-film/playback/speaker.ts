import { FILM_SECONDS } from '../screenplay/timing'
import { SAMPLE_RATE } from './renderSection'
import { outputFailed, webAudioIsMissing, whySoundStayedLocked } from './soundProblem'
import type { SoundtrackSection } from './soundtrack'

const START_DELAY = 0.03
const FADE_SECONDS = 0.015
const RELEASE_PATIENCE = 0.006
const RELEASE_SECONDS = 0.05
const MUTE_PATIENCE = 0.02
const LATEST_EXTENSION = 0.06
const TRUSTED_TIMESTAMP_ERROR = 0.15
const UNLOCK_PATIENCE = 2500
const MILLISECONDS = 1000

interface Take {
  attack: GainNode
  release: GainNode
  sources: AudioBufferSourceNode[]
  startedAt: number
  firstSample: number
  scheduledUntil: number
}

function openContext() {
  if (typeof AudioContext === 'undefined') throw webAudioIsMissing()
  try {
    return new AudioContext({ latencyHint: 'playback', sampleRate: SAMPLE_RATE })
  } catch (cause) {
    throw outputFailed(cause instanceof Error ? cause.message : String(cause))
  }
}

function unlock(context: AudioContext) {
  return new Promise<void>((resolve, reject) => {
    const refuse = () => void whySoundStayedLocked().then(reject)
    const patience = window.setTimeout(refuse, UNLOCK_PATIENCE)
    context
      .resume()
      .then(resolve, refuse)
      .finally(() => window.clearTimeout(patience))
  })
}

export function openSpeaker(onFailure: (cause: unknown) => void) {
  const context = openContext()
  const volume = context.createGain()
  volume.connect(context.destination)
  let take: Take | null = null
  const unlocked = unlock(context)
  unlocked.catch(() => undefined)
  context.addEventListener('error', () => onFailure(outputFailed('the sound output reported an error')))

  const heardContextTime = () => {
    const reported = context.currentTime - (context.outputLatency || 0)
    if (context.state !== 'running') return reported
    const { contextTime = 0, performanceTime = 0 } = context.getOutputTimestamp()
    const measured = contextTime + (performance.now() - performanceTime) / MILLISECONDS
    return performanceTime > 0 && Math.abs(measured - reported) < TRUSTED_TIMESTAMP_ERROR ? measured : reported
  }

  const contextTimeOf = ({ startedAt, firstSample }: Take, sample: number) => startedAt + (sample - firstSample) / SAMPLE_RATE

  const extend = (sections: readonly SoundtrackSection[]) => {
    if (!take) return false
    const { attack, release, sources } = take
    if (sources.length > 0 && contextTimeOf(take, take.scheduledUntil) < context.currentTime + LATEST_EXTENSION) return false
    for (const { startSample, endSample, buffer } of sections) {
      if (endSample <= take.scheduledUntil) continue
      if (!buffer) break
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(attack)
      source.start(contextTimeOf(take, take.scheduledUntil), (take.scheduledUntil - startSample) / SAMPLE_RATE)
      sources.push(source)
      take.scheduledUntil = endSample
    }
    const end = contextTimeOf(take, take.scheduledUntil)
    release.gain.cancelScheduledValues(0)
    release.gain.setValueAtTime(1, Math.max(context.currentTime, end - FADE_SECONDS))
    release.gain.linearRampToValueAtTime(0, end)
    return true
  }

  const stop = () => {
    if (!take) return
    const { release, sources } = take
    const { currentTime } = context
    release.gain.cancelScheduledValues(currentTime)
    release.gain.setTargetAtTime(0, currentTime, RELEASE_PATIENCE)
    for (const source of sources) source.stop(currentTime + RELEASE_SECONDS)
    sources[sources.length - 1].onended = () => release.disconnect()
    take = null
  }

  return {
    unlocked,
    extend,
    stop,
    isPlaying: () => take !== null,
    currentTime: () => context.currentTime,
    awaken() {
      if (context.state !== 'running' && context.state !== 'closed') void context.resume().catch(() => undefined)
    },
    play(sections: readonly SoundtrackSection[], filmTime: number) {
      stop()
      const attack = context.createGain()
      const release = context.createGain()
      const startedAt = Math.ceil((context.currentTime + START_DELAY) * SAMPLE_RATE) / SAMPLE_RATE
      const firstSample = Math.min(FILM_SECONDS * SAMPLE_RATE - 1, Math.round(filmTime * SAMPLE_RATE))
      attack.gain.setValueAtTime(0, startedAt)
      attack.gain.linearRampToValueAtTime(1, startedAt + FADE_SECONDS)
      attack.connect(release).connect(volume)
      take = { attack, release, sources: [], startedAt, firstSample, scheduledUntil: firstSample }
      extend(sections)
    },
    heardFilmTime() {
      if (!take) return null
      const { startedAt, firstSample, scheduledUntil } = take
      const heardSeconds = Math.max(0, heardContextTime() - startedAt)
      return {
        time: Math.min(scheduledUntil, firstSample + heardSeconds * SAMPLE_RATE) / SAMPLE_RATE,
        until: scheduledUntil / SAMPLE_RATE,
        hasBegun: heardSeconds > 0,
      }
    },
    setIsMuted(isMuted: boolean) {
      volume.gain.setTargetAtTime(isMuted ? 0 : 1, context.currentTime, MUTE_PATIENCE)
    },
    close() {
      take = null
      volume.disconnect()
      if (context.state !== 'closed') void context.close()
    },
  }
}

export type Speaker = ReturnType<typeof openSpeaker>
