export class MusicProblem extends Error {}

export const missingWebAudio = () =>
  new MusicProblem('This browser does not support Web Audio, so the music cannot play here.')

export const audioOutputFailed = (cause: unknown) =>
  new MusicProblem(`The browser could not open an audio output: ${describeCause(cause)}`)

export const soundBlocked = () =>
  new MusicProblem('The browser blocked sound on this page. Allow sound in its site settings, then switch Music on again.')

export const instrumentsFailed = (cause: unknown) =>
  new MusicProblem(`The guitar sounds could not be prepared: ${describeCause(cause)}`)

function describeCause(cause: unknown) {
  return cause instanceof Error && cause.message ? cause.message.replace(/\.?$/, '.') : 'it gave no reason.'
}
