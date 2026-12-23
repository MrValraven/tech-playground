export function createFader(context: BaseAudioContext) {
  const node = context.createGain()
  node.gain.value = 0
  let ramp = { from: 0, to: 0, startTime: 0, seconds: 1 }

  const levelNow = () => {
    const progress = Math.min(1, (context.currentTime - ramp.startTime) / ramp.seconds)
    return ramp.from + (ramp.to - ramp.from) * progress
  }

  const fadeTo = (level: number, seconds: number) => {
    ramp = { from: levelNow(), to: level, startTime: context.currentTime, seconds }
    node.gain.cancelScheduledValues(ramp.startTime)
    node.gain.setValueAtTime(ramp.from, ramp.startTime)
    node.gain.linearRampToValueAtTime(level, ramp.startTime + seconds)
  }

  return { node, fadeTo }
}
