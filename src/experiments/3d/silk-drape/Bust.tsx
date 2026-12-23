import { useEffect, useState } from 'react'
import { BufferAttribute, BufferGeometry } from 'three'
import Carved from './Carved'
import type { SculptedSurface } from './sculptedSurface'
import { stones } from './stone'

export default function Bust() {
  const [geometry, setGeometry] = useState<BufferGeometry | null>(null)

  useEffect(() => {
    const worker = new Worker(new URL('./sculptWorker.ts', import.meta.url), { type: 'module' })
    const sculpted = new BufferGeometry()
    worker.onmessage = ({ data }: MessageEvent<SculptedSurface>) => {
      sculpted.setAttribute('position', new BufferAttribute(data.points, 3))
      sculpted.setAttribute('normal', new BufferAttribute(data.normals, 3))
      sculpted.setIndex(new BufferAttribute(data.indices, 1))
      setGeometry(sculpted)
      worker.terminate()
    }
    return () => {
      worker.terminate()
      sculpted.dispose()
    }
  }, [])

  return geometry && <Carved geometry={geometry} material={stones.statuary} />
}
