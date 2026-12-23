import { finishes } from './finishes'

interface FastenerProps {
  position: [number, number, number]
  radius?: number
  slotAngle?: number
  isDark?: boolean
}

export default function Fastener({ position, radius = 0.12, slotAngle = 0.5, isDark = false }: FastenerProps) {
  return (
    <group position={position}>
      <mesh rotation-x={Math.PI / 2} material={isDark ? finishes.knurledBlack : finishes.chrome}>
        <cylinderGeometry args={[radius * 0.86, radius, radius * 0.5, 28]} />
      </mesh>
      {[0, Math.PI / 2].map(turn => (
        <mesh
          key={turn}
          position-z={radius * 0.25}
          rotation-z={slotAngle + turn}
          material={finishes.matteBlack}
        >
          <boxGeometry args={[radius * 1.15, radius * 0.24, 0.012]} />
        </mesh>
      ))}
    </group>
  )
}
