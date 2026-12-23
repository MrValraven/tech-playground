import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, InstancedBufferAttribute, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three'
import type { InstancedMesh } from 'three'
import { MARBLE_RADIUS, MAXIMUM_MARBLES } from './dimensions'
import { finishes } from './finishes'
import { createGlassMarbleMaterial } from './glassMarbleMaterial'
import type { MarblePlayback } from './marblePlayback'
import { useDisposable } from './useDisposable'

const STEEL_INTERVAL = 4
const isSteel = (index: number) => index % STEEL_INTERVAL === STEEL_INTERVAL - 1
const marbleIndices = Array.from({ length: MAXIMUM_MARBLES }, (_, index) => index)
const glassMarbles = marbleIndices.filter(index => !isSteel(index))
const steelMarbles = marbleIndices.filter(isSteel)

const GLASS_PAIRS = [
  ['#0b4fe0', '#ffd21f'],
  ['#ff5a0a', '#ffffff'],
  ['#0a9a5a', '#f7f02c'],
  ['#d3123f', '#ffffff'],
  ['#0aa7c9', '#ff7a1a'],
  ['#7a22d6', '#ff9ad0'],
  ['#ffb400', '#e01e2b'],
  ['#1239b8', '#ffffff'],
  ['#e0218a', '#ffd84a'],
] as const

function createMarbleResources() {
  const glassGeometry = new SphereGeometry(MARBLE_RADIUS, 48, 32)
  const pairs = glassMarbles.map((_, order) => GLASS_PAIRS[order % GLASS_PAIRS.length])
  const flatten = (colors: readonly string[]) =>
    new InstancedBufferAttribute(new Float32Array(colors.flatMap(color => new Color(color).toArray())), 3)
  glassGeometry.setAttribute('firstColor', flatten(pairs.map(([first]) => first)))
  glassGeometry.setAttribute('secondColor', flatten(pairs.map(([, second]) => second)))
  glassGeometry.setAttribute(
    'swirlShape',
    new InstancedBufferAttribute(
      new Float32Array(
        glassMarbles.flatMap((_, order) => [1.3 + ((order * 7) % 5) * 0.35, order * 1.7, order % 3 === 1 ? 1 : 0])
      ),
      3
    )
  )
  return {
    glassGeometry,
    glassMaterial: createGlassMarbleMaterial(),
    steelGeometry: new SphereGeometry(MARBLE_RADIUS, 48, 32),
  }
}

interface MarblesProps {
  playbackRef: RefObject<MarblePlayback | null>
}

export default function Marbles({ playbackRef }: MarblesProps) {
  const resources = useDisposable(createMarbleResources)
  const glassRef = useRef<InstancedMesh>(null)
  const steelRef = useRef<InstancedMesh>(null)
  const pose = useMemo(
    () => ({ matrix: new Matrix4(), position: new Vector3(), rotation: new Quaternion(), scale: new Vector3() }),
    []
  )

  useFrame(() => {
    const playback = playbackRef.current
    if (!playback || !glassRef.current || !steelRef.current) return
    const { machine, blend } = playback
    for (const [mesh, indices] of [
      [glassRef.current, glassMarbles],
      [steelRef.current, steelMarbles],
    ] as const) {
      for (let order = 0; order < indices.length; order++) {
        const marble = machine.marbles[indices[order]]
        pose.position.lerpVectors(marble.previousPosition, marble.position, blend)
        pose.rotation.slerpQuaternions(marble.previousRotation, marble.rotation, blend)
        pose.scale.setScalar(Math.max(0.0001, marble.size))
        mesh.setMatrixAt(order, pose.matrix.compose(pose.position, pose.rotation, pose.scale))
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <>
      <instancedMesh
        ref={glassRef}
        args={[resources.glassGeometry, resources.glassMaterial, glassMarbles.length]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={steelRef}
        args={[resources.steelGeometry, finishes.polishedSteel, steelMarbles.length]}
        castShadow
        frustumCulled={false}
      />
    </>
  )
}
