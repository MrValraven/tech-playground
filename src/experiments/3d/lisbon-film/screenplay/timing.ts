import { secondsAtBeat } from '../../alfama-tram/music/phrasing'
import { BEATS_PER_BAR } from '../../alfama-tram/music/score'

export const MUSIC_STARTS = 3
export const FILM_SECONDS = 134

export const atBar = (bar: number, beat = 1) => MUSIC_STARTS + secondsAtBeat((bar - 1) * BEATS_PER_BAR + beat - 1)

export const LAST_NOTE_ENDS = atBar(33)

const FINAL_BEAT = 33 * BEATS_PER_BAR
const beatTimes = Array.from({ length: FINAL_BEAT + 1 }, (_, beat) => MUSIC_STARTS + secondsAtBeat(beat))

export function beatAt(filmTime: number) {
  let early = 0
  let late = FINAL_BEAT
  while (late - early > 1) {
    const middle = (early + late) >> 1
    if (beatTimes[middle] <= filmTime) early = middle
    else late = middle
  }
  return early + (filmTime - beatTimes[early]) / (beatTimes[late] - beatTimes[early])
}
