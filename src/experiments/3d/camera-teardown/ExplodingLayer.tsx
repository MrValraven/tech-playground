import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'
import Callout from '../../../components/stage/Callout'

export interface LayerLabel {
  text: string
  at: [number, number, number]
}

interface ExplodingLayerProps {
  travel: number
  explosion: number
  label?: LayerLabel
  children: ReactNode
}

export default function ExplodingLayer({ travel, explosion, label, children }: ExplodingLayerProps) {
  const layerRef = useRef<Group>(null)

  useFrame((_, elapsed) => {
    if (!layerRef.current) return
    const { position } = layerRef.current
    position.z = MathUtils.damp(position.z, travel * explosion, 6, Math.min(elapsed, 0.1))
  })

  return (
    <group ref={layerRef}>
      {children}
      {label && <Callout position={label.at} text={label.text} />}
    </group>
  )
}
