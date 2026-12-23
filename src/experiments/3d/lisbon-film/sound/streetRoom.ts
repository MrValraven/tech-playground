import type { Samples } from './signal'

const DELAY_MILLISECONDS = [23.1, 29.7, 37.3, 43.9, 53.3, 61.7]
const REVERBERATION_SECONDS = 1.15
const DAMPING = 0.42
const FEEDBACK_SHARE = 2 / DELAY_MILLISECONDS.length
const LOUDNESS = 0.5

export function createStreetRoom(sampleRate: number) {
  const walls = DELAY_MILLISECONDS.map((milliseconds, wallIndex) => ({
    line: new Float32Array(Math.round((milliseconds / 1000) * sampleRate)),
    keep: 10 ** ((-3 * milliseconds) / 1000 / REVERBERATION_SECONDS),
    side: wallIndex % 2,
    sign: wallIndex % 4 < 2 ? 1 : -1,
    position: 0,
    softened: 0,
  }))

  return (send: Samples, channels: Samples[]) => {
    for (let index = 0; index < send.length; index += 1) {
      let sum = 0
      for (const wall of walls) {
        const heard = wall.line[wall.position]
        wall.softened += (heard - wall.softened) * (1 - DAMPING)
        sum += wall.softened
        channels[wall.side][index] += heard * wall.sign * LOUDNESS
      }
      for (const wall of walls) {
        wall.line[wall.position] = send[index] + (wall.softened - sum * FEEDBACK_SHARE) * wall.keep
        wall.position = wall.position + 1 === wall.line.length ? 0 : wall.position + 1
      }
    }
  }
}
