import { useContext, useEffect, useId, useRef } from 'react'
import type { Object3D } from 'three'
import { CalloutContext } from './calloutRegistry'

interface CalloutProps {
  position: [number, number, number]
  text: string
}

export default function Callout({ position, text }: CalloutProps) {
  const registry = useContext(CalloutContext)
  const id = useId()
  const anchorRef = useRef<Object3D>(null)

  useEffect(() => {
    if (!registry || !anchorRef.current) return
    return registry.register({ id, text, anchor: anchorRef.current })
  }, [registry, id, text])

  return <object3D ref={anchorRef} position={position} />
}
