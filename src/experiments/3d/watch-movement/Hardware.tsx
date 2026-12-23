import type { Vector2 } from 'three'
import { finishes } from './finishes'

interface ScrewProps {
  at: Vector2
  height: number
  radius?: number
  slotAngle?: number
}

export function Screw({ at, height, radius = 0.55, slotAngle = 0.6 }: ScrewProps) {
  return (
    <group position={[at.x, at.y, height]}>
      <mesh castShadow rotation-x={Math.PI / 2} position-z={0.1} material={finishes.bluedSteel}>
        <cylinderGeometry args={[radius * 0.9, radius, 0.26, 40]} />
      </mesh>
      <mesh position-z={0.225} rotation-z={slotAngle} material={finishes.slot}>
        <boxGeometry args={[radius * 1.7, radius * 0.2, 0.03]} />
      </mesh>
    </group>
  )
}

interface JewelProps {
  at: Vector2
  height: number
  radius?: number
}

export function Jewel({ at, height, radius = 0.42 }: JewelProps) {
  return (
    <group position={[at.x, at.y, height]}>
      <mesh material={finishes.gold}>
        <torusGeometry args={[radius * 1.22, radius * 0.17, 16, 48]} />
      </mesh>
      <mesh scale-z={0.35} material={finishes.ruby}>
        <sphereGeometry args={[radius * 1.1, 40, 24]} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-z={radius * 0.36} material={finishes.steel}>
        <cylinderGeometry args={[radius * 0.2, radius * 0.24, 0.08, 20]} />
      </mesh>
    </group>
  )
}

interface ArborProps {
  from: number
  to: number
  radius?: number
}

export function Arbor({ from, to, radius = 0.13 }: ArborProps) {
  return (
    <mesh castShadow rotation-x={Math.PI / 2} position-z={(from + to) / 2} material={finishes.steel}>
      <cylinderGeometry args={[radius, radius, to - from, 24]} />
    </mesh>
  )
}

interface PillarProps {
  at: Vector2
  from: number
  to: number
}

export function Pillar({ at, from, to }: PillarProps) {
  return (
    <mesh
      castShadow
      receiveShadow
      rotation-x={Math.PI / 2}
      position={[at.x, at.y, (from + to) / 2]}
      material={finishes.bridgeEdge}
    >
      <cylinderGeometry args={[0.72, 0.72, to - from, 40]} />
    </mesh>
  )
}
