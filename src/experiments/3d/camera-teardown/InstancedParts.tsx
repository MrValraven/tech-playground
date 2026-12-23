import { useLayoutEffect, useRef } from 'react'
import { Object3D } from 'three'
import type { BufferGeometry, InstancedMesh, Material } from 'three'

export interface PartPlacement {
  position: readonly [number, number, number]
  scale?: readonly [number, number, number]
  turn?: number
}

interface InstancedPartsProps {
  geometry: BufferGeometry
  material: Material
  placements: readonly PartPlacement[]
}

const placer = new Object3D()

export default function InstancedParts({ geometry, material, placements }: InstancedPartsProps) {
  const meshRef = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    placements.forEach(({ position, scale = [1, 1, 1], turn = 0 }, index) => {
      placer.position.set(...position)
      placer.scale.set(...scale)
      placer.rotation.set(0, 0, turn)
      placer.updateMatrix()
      mesh.setMatrixAt(index, placer.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [placements])

  return <instancedMesh ref={meshRef} castShadow args={[geometry, material, placements.length]} />
}
