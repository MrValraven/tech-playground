import { useLayoutEffect, useRef } from 'react'
import { Matrix4, Quaternion, Vector3 } from 'three'
import type { InstancedMesh, Material } from 'three'
import type { Joint, Rod } from './supports'

const VERTICAL = new Vector3(0, 1, 0)

interface RodsProps {
  rods: readonly Rod[]
  material: Material
}

export function Rods({ rods, material }: RodsProps) {
  const meshRef = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const matrix = new Matrix4()
    const direction = new Vector3()
    const rotation = new Quaternion()
    rods.forEach(({ from, to, radius }, index) => {
      direction.copy(to).sub(from)
      const length = direction.length()
      rotation.setFromUnitVectors(VERTICAL, direction.normalize())
      matrix.compose(from.clone().add(to).multiplyScalar(0.5), rotation, new Vector3(radius, length, radius))
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [rods])

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, rods.length]} castShadow receiveShadow material={material}>
      <cylinderGeometry args={[1, 1, 1, 20]} />
    </instancedMesh>
  )
}

interface JointsProps {
  joints: readonly Joint[]
  material: Material
}

export function Joints({ joints, material }: JointsProps) {
  const meshRef = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const matrix = new Matrix4()
    joints.forEach(({ position, radius }, index) => {
      matrix.makeScale(radius, radius, radius).setPosition(position)
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [joints])

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, joints.length]} castShadow material={material}>
      <sphereGeometry args={[1, 20, 14]} />
    </instancedMesh>
  )
}
