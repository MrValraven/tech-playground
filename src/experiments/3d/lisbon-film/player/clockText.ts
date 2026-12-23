const SECONDS_PER_MINUTE = 60

const split = (time: number) => {
  const whole = Math.floor(time)
  return { minutes: Math.floor(whole / SECONDS_PER_MINUTE), seconds: whole % SECONDS_PER_MINUTE }
}

const counted = (amount: number, unit: string) => `${amount} ${unit}${amount === 1 ? '' : 's'}`

export const clockText = (time: number) => {
  const { minutes, seconds } = split(time)
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export const spokenTime = (time: number) => {
  const { minutes, seconds } = split(time)
  return `${counted(minutes, 'minute')} ${counted(seconds, 'second')}`
}

export const lengthText = (time: number) => {
  const { minutes, seconds } = split(time)
  return `${minutes} min ${seconds} s`
}
