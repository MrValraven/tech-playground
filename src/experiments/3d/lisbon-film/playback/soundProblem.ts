export const webAudioIsMissing = () => new Error('this browser does not support Web Audio')

export const outputFailed = (reason: string) =>
  new Error(`the browser could not reach the speakers or headphones${reason ? ` (${reason.replace(/\.$/, '')})` : ''}`)

export const outputStopped = () => new Error('the speakers or headphones stopped taking sound. Check the sound output of this device and reload')

const soundIsBlocked = () => new Error('the browser is blocking sound on this page. Allow sound in its site settings and reload')

const outputIsMissing = () => new Error('this device has no speakers or headphones connected')

async function hasNoOutput() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    return devices.length > 0 && !devices.some(({ kind }) => kind === 'audiooutput')
  } catch {
    return false
  }
}

export async function whySoundStayedLocked() {
  if (await hasNoOutput()) return outputIsMissing()
  const isPressed = navigator.userActivation?.hasBeenActive ?? false
  return isPressed ? outputFailed('it did not start in time') : soundIsBlocked()
}

const reasonOf = (cause: unknown) => (cause instanceof Error && cause.message ? cause.message : String(cause)).replace(/\.$/, '')

export const explainSilence = (cause: unknown) => `Playing without sound because ${reasonOf(cause)}.`

export const soundtrackFailed = (cause: unknown) => new Error(`the music and street sounds could not be made (${reasonOf(cause)})`)
