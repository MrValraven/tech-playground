const LONGEST_COUNTED_GAP = 0.1
const AWAKEN_AFTER = 0.4
const GIVE_UP_AFTER = 2.5

export function createSilenceWatch() {
  let lastSpeakerTime = -1
  let stillSeconds = 0

  return {
    restart() {
      lastSpeakerTime = -1
      stillSeconds = 0
    },
    check(speakerTime: number, elapsed: number) {
      if (speakerTime === lastSpeakerTime) stillSeconds += Math.min(elapsed, LONGEST_COUNTED_GAP)
      else stillSeconds = 0
      lastSpeakerTime = speakerTime
      if (stillSeconds > GIVE_UP_AFTER) return 'stopped'
      return stillSeconds > AWAKEN_AFTER ? 'asleep' : 'awake'
    },
  }
}
