import type { SoundBank } from './soundBank'

export function prepareSoundBank(sampleRate: number, signal?: AbortSignal) {
  return new Promise<SoundBank>((resolve, reject) => {
    const worker = new Worker(new URL('./soundBankWorker.ts', import.meta.url), { type: 'module' })
    const finish = () => {
      worker.terminate()
      signal?.removeEventListener('abort', abandon)
    }
    const abandon = () => {
      finish()
      reject(new DOMException('The music was switched off', 'AbortError'))
    }
    worker.onmessage = ({ data }: MessageEvent<SoundBank>) => {
      finish()
      resolve(data)
    }
    worker.onerror = event => {
      finish()
      reject(new Error(event.message || 'the background script did not load'))
    }
    signal?.addEventListener('abort', abandon)
    worker.postMessage(sampleRate)
  })
}
