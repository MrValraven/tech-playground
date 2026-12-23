import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { MathUtils } from 'three'
import { IRIS, irisBladeAngleAt } from './dimensions'
import { finishes } from './finishes'
import { createIrisBladeGeometry } from './irisGeometry'
import { createTubeGeometry } from './turnedGeometry'

const bladeAngles = Array.from({ length: IRIS.bladeCount }, (_, blade) => (blade / IRIS.bladeCount) * Math.PI * 2)

interface IrisProps {
  apertureStop: number
}

export default function Iris({ apertureStop }: IrisProps) {
  const pivotRefs = useRef<(Group | null)[]>([])
  const leverRef = useRef<Group>(null)
  const easedStopRef = useRef(apertureStop)
  const geometries = useMemo(
    () => ({
      blade: createIrisBladeGeometry(),
      basePlate: createTubeGeometry({ innerRadius: IRIS.openRadius, outerRadius: 2.4, back: -0.2, front: -0.08 }),
      rim: createTubeGeometry({ innerRadius: 2.32, outerRadius: 2.42, back: -0.2, front: 0.34 }),
      cover: createTubeGeometry({ innerRadius: 2.12, outerRadius: 2.42, back: 0.24, front: 0.36, chamfer: 0.05 }),
      actuator: createTubeGeometry({ innerRadius: 2.05, outerRadius: 2.36, back: -0.3, front: -0.22 }),
    }),
    []
  )

  useFrame((_, elapsed) => {
    easedStopRef.current = MathUtils.damp(easedStopRef.current, apertureStop, 6, Math.min(elapsed, 0.1))
    const bladeAngle = irisBladeAngleAt(easedStopRef.current)
    pivotRefs.current.forEach(pivot => {
      if (pivot) pivot.rotation.z = bladeAngle
    })
    if (leverRef.current) leverRef.current.rotation.z = -bladeAngle * 0.8
  })

  return (
    <group>
      <mesh castShadow geometry={geometries.basePlate} material={finishes.knurledBlack} />
      <mesh castShadow geometry={geometries.rim} material={finishes.brass} />
      <mesh castShadow geometry={geometries.cover} material={finishes.brass} />
      <group ref={leverRef}>
        <mesh geometry={geometries.actuator} material={finishes.brass} />
        <mesh castShadow position={[0, 2.44, -0.26]} material={finishes.chrome}>
          <boxGeometry args={[0.2, 0.22, 0.08]} />
        </mesh>
      </group>
      {bladeAngles.map((angle, blade) => (
        <group key={angle} rotation-z={angle}>
          <group position-x={IRIS.pivotRadius}>
            <group
              ref={pivot => {
                pivotRefs.current[blade] = pivot
              }}
            >
              <mesh geometry={geometries.blade} material={finishes.irisBlade} />
            </group>
            <mesh rotation-x={Math.PI / 2} position-z={0.1} material={finishes.chrome}>
              <cylinderGeometry args={[0.065, 0.065, 0.28, 20]} />
            </mesh>
          </group>
        </group>
      ))}
      {bladeAngles.slice(0, 5).map((_, index) => {
        const angle = (index / 5) * Math.PI * 2 + 0.31
        return (
          <mesh
            key={angle}
            rotation-x={Math.PI / 2}
            position={[Math.cos(angle) * 2.27, Math.sin(angle) * 2.27, 0.36]}
            material={finishes.chrome}
          >
            <cylinderGeometry args={[0.07, 0.08, 0.05, 20]} />
          </mesh>
        )
      })}
    </group>
  )
}
