import { notesInReach } from './performance'
import { renderSoundBank } from './soundBank'

addEventListener('message', ({ data: sampleRate }: MessageEvent<number>) => {
  const bank = renderSoundBank(sampleRate, notesInReach())
  const channels = [
    ...bank.voices.flatMap(voice => voice.channels),
    ...bank.room,
    ...bank.sympatheticStrings,
    ...bank.celloBody,
  ]
  postMessage(bank, { transfer: channels.map(channel => channel.buffer) })
})
