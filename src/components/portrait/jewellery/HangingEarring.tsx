import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Euler, Matrix4, Vector3 } from 'three'
import type { BufferGeometry, Group, Material } from 'three'
import { poseMatrixAt, poseUniforms } from '../figure/pose'
import type { EarringDrop } from './jewelMeshes'
import { advanceSwing, createSwing, writeSwingMatrix } from './swing'
import type { Swing } from './swing'

export interface TierGeometries {
  metal: BufferGeometry
  glaze: BufferGeometry | null
}

interface HangingEarringProps {
  drop: EarringDrop
  geometries: TierGeometries[]
  metal: Material
  glaze: Material
}

const headMatrix = new Matrix4()
const headTurn = new Euler(0, 0, 0, 'YXZ')
const pivot = new Vector3()

export default function HangingEarring({ drop, geometries, metal, glaze }: HangingEarringProps) {
  const groupsRef = useRef<(Group | null)[]>([])
  const swingsRef = useRef<Swing[]>([])

  useFrame((_, delta) => {
    poseMatrixAt(drop.pivot[1], drop.pivot[2], headMatrix)
    headTurn.setFromQuaternion(poseUniforms.headQuaternion.value)
    pivot.set(...drop.pivot).applyMatrix4(headMatrix)
    for (let index = 0; index < drop.tiers.length; index++) {
      const group = groupsRef.current[index]
      const swing = (swingsRef.current[index] ??= createSwing())
      if (!group) return
      const { hangFrom, swingLength } = drop.tiers[index]
      if (index > 0) {
        const upperGroup = groupsRef.current[index - 1]
        if (!upperGroup) return
        pivot.set(...hangFrom).applyMatrix4(upperGroup.matrix)
      }
      advanceSwing(swing, delta, {
        pivot,
        length: swingLength,
        facing: drop.facing + headTurn.y,
        phase: index * 2.1 + drop.facing,
        inwardLimit: drop.inwardLimit,
        outwardSign: Math.sign(drop.pivot[0]),
      })
      writeSwingMatrix(swing, pivot, group.matrix)
      group.matrixWorldNeedsUpdate = true
    }
  })

  return geometries.map((tier, index) => (
    <group
      key={index}
      matrixAutoUpdate={false}
      ref={group => {
        groupsRef.current[index] = group
      }}
    >
      <mesh castShadow receiveShadow frustumCulled={false} geometry={tier.metal} material={metal} />
      {tier.glaze && <mesh castShadow receiveShadow frustumCulled={false} geometry={tier.glaze} material={glaze} />}
    </group>
  ))
}
