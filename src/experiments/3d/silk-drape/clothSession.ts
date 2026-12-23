import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three'
import { PADDED_LENGTH, PADDED_POINTS } from './clothGrid'
import type { ClothCommand, ClothFrame } from './clothProtocol'

export interface ClothSession {
  pointTexture: DataTexture
  paddedPoints: Float32Array
  start: () => () => void
  send: (command: ClothCommand) => void
  advance: (elapsed: number) => void
  hasCloth: () => boolean
}

export function createClothSession(): ClothSession {
  const paddedPoints = new Float32Array(PADDED_LENGTH)
  const pointTexture = new DataTexture(paddedPoints, PADDED_POINTS, PADDED_POINTS, RGBAFormat, FloatType)
  pointTexture.minFilter = NearestFilter
  pointTexture.magFilter = NearestFilter
  pointTexture.generateMipmaps = false
  pointTexture.needsUpdate = true

  let worker: Worker | null = null
  let spareBuffer: ArrayBuffer | null = null
  let owedTime = 0
  let hasReceivedCloth = false
  const settings = new Map<ClothCommand['type'], ClothCommand>()

  const send = (command: ClothCommand) => {
    if (command.type === 'form' || command.type === 'fabric' || command.type === 'wind') {
      settings.set(command.type, command)
    }
    worker?.postMessage(command)
  }

  const start = () => {
    const startedWorker = new Worker(new URL('./clothWorker.ts', import.meta.url), { type: 'module' })
    startedWorker.onmessage = ({ data }: MessageEvent<ClothFrame>) => {
      if (data.hasMoved) {
        paddedPoints.set(new Float32Array(data.buffer))
        pointTexture.needsUpdate = true
        hasReceivedCloth = true
      }
      spareBuffer = data.buffer
    }
    worker = startedWorker
    spareBuffer = new ArrayBuffer(PADDED_LENGTH * 4)
    settings.forEach(command => startedWorker.postMessage(command))
    return () => {
      startedWorker.terminate()
      worker = null
      spareBuffer = null
    }
  }

  const advance = (elapsed: number) => {
    owedTime = Math.min(owedTime + elapsed, 0.1)
    if (!worker || !spareBuffer) return
    const buffer = spareBuffer
    spareBuffer = null
    worker.postMessage({ type: 'advance', elapsed: owedTime, buffer } satisfies ClothCommand, [buffer])
    owedTime = 0
  }

  return { pointTexture, paddedPoints, start, send, advance, hasCloth: () => hasReceivedCloth }
}
