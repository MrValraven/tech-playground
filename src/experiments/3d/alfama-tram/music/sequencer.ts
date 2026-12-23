import type { Band } from './band'
import { performPass } from './performance'
import { passSeconds } from './phrasing'

const RECOVERY_SECONDS = 0.1

export function createSequencer(band: Band, firstPassTime: number) {
  let passIndex = 0
  let passTime = firstPassTime
  let notes = performPass(passIndex)
  let nextNoteIndex = 0

  const nextNoteTime = () => passTime + notes[nextNoteIndex].time

  const advance = () => {
    nextNoteIndex += 1
    if (nextNoteIndex < notes.length) return
    passIndex += 1
    passTime += passSeconds
    notes = performPass(passIndex)
    nextNoteIndex = 0
  }

  const scheduleBetween = (currentTime: number, horizon: number) => {
    if (nextNoteTime() < currentTime) passTime += currentTime + RECOVERY_SECONDS - nextNoteTime()
    while (nextNoteTime() < horizon) {
      band.play(notes[nextNoteIndex], nextNoteTime())
      advance()
    }
  }

  return { scheduleBetween }
}
