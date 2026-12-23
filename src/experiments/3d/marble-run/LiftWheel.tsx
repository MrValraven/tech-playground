import { useLayoutEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { ExtrudeGeometry, Matrix4, Shape, Vector3 } from 'three'
import type { Group, InstancedMesh } from 'three'
import { MARBLE_RADIUS, WHEEL } from './dimensions'
import { finishes } from './finishes'
import { Joints, Rods } from './Rods'
import type { Joint, Rod } from './supports'
import { useDisposable } from './useDisposable'

const OUTER_RING_TUBE = 0.055
const OUTER_RING_RADIUS = WHEEL.carryRadius - MARBLE_RADIUS - 0.03 - OUTER_RING_TUBE
const INNER_RING_RADIUS = OUTER_RING_RADIUS - 0.42
const SPOKE_COUNT = 14
const CUP_INNER_RADIUS = MARBLE_RADIUS + 0.02
const CUP_THICKNESS = 0.04
const CUP_WIDTH = 0.2
const CUP_LIP_ANGLE = Math.PI * 0.4
const CUP_ROOT_ANGLE = -Math.PI * 0.62
const COLUMN_DEPTH = -0.85

function createCupGeometry() {
  const shape = new Shape()
  shape.absarc(0, 0, CUP_INNER_RADIUS + CUP_THICKNESS, CUP_ROOT_ANGLE, CUP_LIP_ANGLE, false)
  shape.absarc(0, 0, CUP_INNER_RADIUS, CUP_LIP_ANGLE, CUP_ROOT_ANGLE, true)
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, { depth: CUP_WIDTH, bevelEnabled: false, curveSegments: 32 })
  geometry.translate(0, 0, -CUP_WIDTH / 2)
  return geometry
}

const createWheelGeometries = () => ({ cup: createCupGeometry() })

function createSpokes() {
  const rods: Rod[] = []
  const joints: Joint[] = []
  const pointAt = (angle: number, radius: number, z = 0) =>
    new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, z)
  for (let spoke = 0; spoke < SPOKE_COUNT; spoke++) {
    const angle = (spoke / SPOKE_COUNT) * Math.PI * 2
    rods.push({ from: pointAt(angle, 0.3), to: pointAt(angle, INNER_RING_RADIUS), radius: 0.024 })
  }
  for (let pin = 0; pin < WHEEL.cupCount; pin++) {
    const angle = (pin / WHEEL.cupCount) * Math.PI * 2 - Math.PI / 2
    rods.push({ from: pointAt(angle, INNER_RING_RADIUS), to: pointAt(angle, OUTER_RING_RADIUS), radius: 0.026 })
    joints.push({ position: pointAt(angle, INNER_RING_RADIUS), radius: 0.055 })
  }
  return { rods, joints }
}

interface LiftWheelProps {
  wheelRef: RefObject<Group | null>
}

export default function LiftWheel({ wheelRef }: LiftWheelProps) {
  const geometries = useDisposable(createWheelGeometries)
  const spokes = useMemo(() => createSpokes(), [])
  const cupsRef = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = cupsRef.current
    if (!mesh) return
    const matrix = new Matrix4()
    for (let cup = 0; cup < WHEEL.cupCount; cup++) {
      const angle = (cup / WHEEL.cupCount) * Math.PI * 2
      matrix.makeRotationZ(angle + Math.PI)
      matrix.setPosition(Math.sin(angle) * WHEEL.carryRadius, -Math.cos(angle) * WHEEL.carryRadius, 0)
      mesh.setMatrixAt(cup, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [])

  return (
    <group position={[WHEEL.x, WHEEL.y, WHEEL.z]}>
      <group ref={wheelRef}>
        <mesh castShadow material={finishes.steel}>
          <torusGeometry args={[OUTER_RING_RADIUS, OUTER_RING_TUBE, 16, 200]} />
        </mesh>
        <mesh castShadow material={finishes.steel}>
          <torusGeometry args={[INNER_RING_RADIUS, 0.035, 12, 180]} />
        </mesh>
        <Rods rods={spokes.rods} material={finishes.steel} />
        <Joints joints={spokes.joints} material={finishes.steel} />
        <instancedMesh
          ref={cupsRef}
          args={[geometries.cup, finishes.cobalt, WHEEL.cupCount]}
          castShadow
        />
        <mesh castShadow rotation-x={Math.PI / 2} material={finishes.cobalt}>
          <cylinderGeometry args={[0.42, 0.42, 0.3, 64]} />
        </mesh>
        <mesh castShadow rotation-x={Math.PI / 2} position-z={0.19} material={finishes.steel}>
          <cylinderGeometry args={[0.16, 0.24, 0.12, 48]} />
        </mesh>
      </group>
      <mesh castShadow rotation-x={Math.PI / 2} position-z={COLUMN_DEPTH / 2} material={finishes.steel}>
        <cylinderGeometry args={[0.11, 0.11, -COLUMN_DEPTH, 32]} />
      </mesh>
      <mesh castShadow rotation-x={Math.PI / 2} position-z={COLUMN_DEPTH} material={finishes.steel}>
        <cylinderGeometry args={[0.3, 0.3, 0.34, 48]} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, -WHEEL.y / 2, COLUMN_DEPTH]} material={finishes.steel}>
        <cylinderGeometry args={[0.1, 0.19, WHEEL.y, 40]} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, -WHEEL.y + 0.07, COLUMN_DEPTH]} material={finishes.steel}>
        <cylinderGeometry args={[0.3, 0.42, 0.14, 48]} />
      </mesh>
    </group>
  )
}
