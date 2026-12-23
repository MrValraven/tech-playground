export function runWorkerTask<Result>(worker: Worker, task: string) {
  return new Promise<Result>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<Result>) => {
      worker.terminate()
      resolve(data)
    }
    worker.onerror = ({ message }) => {
      worker.terminate()
      reject(new Error(`The portrait could not be built because ${task} failed: ${message || 'its worker script did not load'}`))
    }
  })
}

export function shareWork<Result>(build: () => Promise<Result>) {
  let workInProgress: Promise<Result> | null = null
  return () => {
    workInProgress ??= build().finally(() => {
      workInProgress = null
    })
    return workInProgress
  }
}

function collectBuffers(value: unknown, buffers: Set<ArrayBuffer>) {
  if (ArrayBuffer.isView(value)) buffers.add(value.buffer as ArrayBuffer)
  else if (value && typeof value === 'object') for (const entry of Object.values(value)) collectBuffers(entry, buffers)
}

export function deliverWork(result: object) {
  const buffers = new Set<ArrayBuffer>()
  collectBuffers(result, buffers)
  const scope = self as unknown as { postMessage: (message: object, transfer: Transferable[]) => void }
  scope.postMessage(result, [...buffers])
}
