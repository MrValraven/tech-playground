import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils } from 'three'
import type { Group, PointLight, Vector3 } from 'three'
import { ambience } from './ambience'

interface StreetLampsProps {
  positions: Vector3[]
  strength: number
  reach: number
}

export default function StreetLamps({ positions, strength, reach }: StreetLampsProps) {
  const groupRef = useRef<Group>(null)

  useFrame(() => {
    const lampShare = MathUtils.smoothstep(ambience.sky.nightShare, 0.2, 0.5)
    groupRef.current?.children.forEach(lamp => {
      const light = lamp as PointLight
      light.intensity = lampShare * strength
    })
  })

  return (
    <group ref={groupRef}>
      {positions.map(({ x, y, z }) => (
        <pointLight key={`${x},${z}`} position={[x, y - 0.25, z + 0.15]} color="#ffae57" distance={reach} decay={1.9} intensity={0} />
      ))}
    </group>
  )
}
