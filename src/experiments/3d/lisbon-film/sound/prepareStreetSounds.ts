import type { Samples } from './signal'
import type { SectionSpan } from './streetSounds'
import type { StreetSoundsRequest } from './streetSoundsWorker'

interface Delivery {
  resolve: (channels: Samples[]) => void
  reject: (cause: Error) => void
}

export function prepareStreetSounds(sampleRate: number, sections: SectionSpan[], signal: AbortSignal): Promise<Samples[]>[] {
  const worker = new Worker(new URL('./streetSoundsWorker.ts', import.meta.url), { type: 'module' })
  const waiting: Delivery[] = []
  const deliveries = sections.map(() => new Promise<Samples[]>((resolve, reject) => waiting.push({ resolve, reject })))
  deliveries.forEach(delivery => delivery.catch(() => undefined))

  const finish = () => {
    worker.terminate()
    signal.removeEventListener('abort', leave)
  }
  const abandon = (cause: Error) => {
    finish()
    waiting.forEach(({ reject }) => reject(cause))
  }
  const leave = () => abandon(new DOMException('The film page was left', 'AbortError'))

  worker.onmessage = ({ data }: MessageEvent<Samples[]>) => {
    waiting.shift()?.resolve(data)
    if (waiting.length === 0) finish()
  }
  worker.onerror = event => abandon(new Error(event.message || 'the background script for the street sounds did not load'))
  signal.addEventListener('abort', leave)
  const request: StreetSoundsRequest = { sampleRate, sections }
  worker.postMessage(request)
  return deliveries
}
