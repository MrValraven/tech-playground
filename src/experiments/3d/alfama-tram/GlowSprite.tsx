import type { Vector3Tuple } from 'three'
import { glowMaterial } from './glow'

interface GlowSpriteProps {
  position: Vector3Tuple
  size: number
}

export default function GlowSprite({ position, size }: GlowSpriteProps) {
  return (
    <mesh position={position} scale={size} material={glowMaterial} renderOrder={5} frustumCulled={false}>
      <planeGeometry />
    </mesh>
  )
}
