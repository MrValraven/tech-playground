import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'

interface ExplodingLayerProps {
  lift: number
  spread: number
  children: ReactNode
}

export default function ExplodingLayer({ lift, spread, children }: ExplodingLayerProps) {
  const layerRef = useRef<Group>(null)

  useFrame((_, elapsed) => {
    if (!layerRef.current) return
    layerRef.current.position.z = MathUtils.damp(layerRef.current.position.z, lift * spread, 7, elapsed)
  })

  return <group ref={layerRef}>{children}</group>
}
