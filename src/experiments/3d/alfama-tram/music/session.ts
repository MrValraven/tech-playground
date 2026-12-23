import { createBand } from './band'
import { createFader } from './fader'
import { audioOutputFailed, instrumentsFailed, missingWebAudio, soundBlocked } from './musicProblem'
import { prepareSoundBank } from './prepareSoundBank'
import { createSequencer } from './sequencer'

const LOOKAHEAD_SECONDS = 2.5
const SCHEDULING_INTERVAL = 400
const LEAD_SECONDS = 0.12
const UNLOCK_PATIENCE = 2500

export type MusicSession = ReturnType<typeof openSession>

function openContext() {
  if (typeof AudioContext === 'undefined') throw missingWebAudio()
  try {
    return new AudioContext({ latencyHint: 'playback' })
  } catch (cause) {
    throw audioOutputFailed(cause)
  }
}

function unlock(context: AudioContext) {
  return new Promise<void>((resolve, reject) => {
    const patience = setTimeout(() => reject(soundBlocked()), UNLOCK_PATIENCE)
    context
      .resume()
      .then(resolve, () => reject(soundBlocked()))
      .finally(() => clearTimeout(patience))
  })
}

export function openSession() {
  const context = openContext()
  const fader = createFader(context)
  fader.node.connect(context.destination)
  const abortController = new AbortController()
  let schedulingTimer: number | undefined

  const start = async () => {
    const [bank] = await Promise.all([
      prepareSoundBank(context.sampleRate, abortController.signal).catch(cause => {
        throw instrumentsFailed(cause)
      }),
      unlock(context),
    ])
    if (abortController.signal.aborted) return
    const band = createBand(context, bank)
    band.output.connect(fader.node)
    const sequencer = createSequencer(band, context.currentTime + LEAD_SECONDS)
    const schedule = () => sequencer.scheduleBetween(context.currentTime, context.currentTime + LOOKAHEAD_SECONDS)
    schedule()
    schedulingTimer = window.setInterval(schedule, SCHEDULING_INTERVAL)
  }

  const close = () => {
    abortController.abort()
    window.clearInterval(schedulingTimer)
    if (context.state !== 'closed') void context.close()
  }

  return { started: start(), isAudible: () => schedulingTimer !== undefined, fadeTo: fader.fadeTo, close }
}
