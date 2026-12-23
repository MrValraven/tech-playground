import { useEffect, useMemo } from 'react'
import { InstancedMesh, Matrix4, PlaneGeometry } from 'three'
import type { Vector3 } from 'three'
import { glowMaterial } from './glow'

interface LanternGlowsProps {
  positions: Vector3[]
  size: number
}

function createGlows(positions: Vector3[], size: number) {
  const mesh = new InstancedMesh(new PlaneGeometry(), glowMaterial, positions.length)
  positions.forEach((position, index) => {
    mesh.setMatrixAt(index, new Matrix4().makeScale(size, size, size).setPosition(position))
  })
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  return mesh
}

export default function LanternGlows({ positions, size }: LanternGlowsProps) {
  const glows = useMemo(() => createGlows(positions, size), [positions, size])

  useEffect(
    () => () => {
      glows.geometry.dispose()
      glows.dispose()
    },
    [glows]
  )

  return <primitive object={glows} />
}
