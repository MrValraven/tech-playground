import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'
import { createCenteredHole, createCenteredShape, createSlabGeometry } from './bodyGeometry'
import Fastener from './Fastener'
import { finishes } from './finishes'
import { firstCurtainOpeningAt, secondCurtainClosingAt } from './shutterCycle'
import { createKnurledRingGeometry } from './turnedGeometry'

const LEAF_COUNT = 5
const LEAF_HEIGHT = 0.6
const LEAF_WIDTH = 4.15
const leaves = Array.from({ length: LEAF_COUNT }, (_, leaf) => leaf)

function spreadHeightAt(leaf: number) {
  return -1 + leaf * 0.5
}

interface CurtainProps {
  direction: 1 | -1
  depth: number
  leafRefs: RefObject<(Group | null)[]>
}

function Curtain({ direction, depth, leafRefs }: CurtainProps) {
  return leaves.map(leaf => (
    <group
      key={leaf}
      position={[0, spreadHeightAt(leaf), depth + leaf * 0.014 * direction]}
      ref={group => {
        leafRefs.current[leaf] = group
      }}
    >
      <mesh castShadow material={finishes.curtain}>
        <boxGeometry args={[LEAF_WIDTH, LEAF_HEIGHT, 0.01]} />
      </mesh>
      <mesh position={[0, (-direction * LEAF_HEIGHT) / 2, 0]} material={finishes.curtainEdge}>
        <boxGeometry args={[LEAF_WIDTH, 0.022, 0.014]} />
      </mesh>
    </group>
  ))
}

function placeLeaves(leafGroups: readonly (Group | null)[], foldShare: number, direction: 1 | -1) {
  leafGroups.forEach((group, leaf) => {
    if (!group) return
    const foldedHeight = direction * 1.66 + (leaf - 2) * 0.03
    group.position.y = MathUtils.lerp(spreadHeightAt(leaf), foldedHeight, foldShare)
  })
}

function createShutterGeometries() {
  const frontPlate = createCenteredShape(5.6, 4.7, 0.22)
  frontPlate.holes.push(createCenteredHole(3.7, 2.5, 0.06))
  const rearPlate = createCenteredShape(5.6, 4.7, 0.22)
  rearPlate.holes.push(createCenteredHole(3.7, 2.5, 0.06))
  const lip = createCenteredShape(4, 2.8, 0.12)
  lip.holes.push(createCenteredHole(3.7, 2.5, 0.06))
  return {
    frontPlate: createSlabGeometry(frontPlate, 0.46, 0.53, 0.018, 1),
    rearPlate: createSlabGeometry(rearPlate, 0.12, 0.19, 0.018, 1),
    lip: createSlabGeometry(lip, 0.52, 0.58, 0.02, 1),
    largeGear: createKnurledRingGeometry({ innerRadius: 0.1, outerRadius: 0.36, toothDepth: 0.06, teeth: 30, back: 0.53, front: 0.61, chamfer: 0.015 }),
    smallGear: createKnurledRingGeometry({ innerRadius: 0.05, outerRadius: 0.2, toothDepth: 0.05, teeth: 16, back: 0.53, front: 0.64, chamfer: 0.015 }),
  }
}

interface ShutterUnitProps {
  shutterTimeRef: RefObject<number>
}

export default function ShutterUnit({ shutterTimeRef }: ShutterUnitProps) {
  const geometries = useMemo(() => createShutterGeometries(), [])
  const firstLeafRefs = useRef<(Group | null)[]>([])
  const secondLeafRefs = useRef<(Group | null)[]>([])
  const largeGearRef = useRef<Group>(null)
  const smallGearRef = useRef<Group>(null)

  useFrame(() => {
    const opening = firstCurtainOpeningAt(shutterTimeRef.current)
    const closing = secondCurtainClosingAt(shutterTimeRef.current)
    placeLeaves(firstLeafRefs.current, opening, -1)
    placeLeaves(secondLeafRefs.current, 1 - closing, 1)
    if (largeGearRef.current) largeGearRef.current.rotation.z = (opening + closing) * 2.4
    if (smallGearRef.current) smallGearRef.current.rotation.z = (opening + closing) * -4.5
  })

  return (
    <group>
      <mesh castShadow receiveShadow geometry={geometries.rearPlate} material={finishes.darkSteel} />
      <mesh castShadow receiveShadow geometry={geometries.frontPlate} material={finishes.darkSteel} />
      <mesh geometry={geometries.lip} material={finishes.matteBlack} />
      <Curtain direction={-1} depth={0.38} leafRefs={firstLeafRefs} />
      <Curtain direction={1} depth={0.26} leafRefs={secondLeafRefs} />
      {[
        [0, 2.26, 5.4, 0.1],
        [0, -2.26, 5.4, 0.1],
        [2.7, 0, 0.1, 4.4],
        [-2.7, 0, 0.1, 4.4],
      ].map(([x, y, width, height]) => (
        <mesh key={`${x},${y}`} castShadow position={[x, y, 0.32]} material={finishes.knurledBlack}>
          <boxGeometry args={[width, height, 0.3]} />
        </mesh>
      ))}
      <group ref={largeGearRef} position={[-2.33, 0.62, 0]}>
        <mesh castShadow geometry={geometries.largeGear} material={finishes.brass} />
      </group>
      <group ref={smallGearRef} position={[-2.33, 0.1, 0]}>
        <mesh castShadow geometry={geometries.smallGear} material={finishes.satinSteel} />
      </group>
      {[-0.55, -1.15].map(y => (
        <group key={y} position={[-2.33, y, 0.62]}>
          <mesh castShadow rotation-z={Math.PI / 2} material={finishes.copper}>
            <cylinderGeometry args={[0.15, 0.15, 0.4, 32]} />
          </mesh>
          {[-0.23, 0.23].map(x => (
            <mesh key={x} castShadow position-x={x} rotation-z={Math.PI / 2} material={finishes.chrome}>
              <cylinderGeometry args={[0.19, 0.19, 0.05, 32]} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[1.4, 1.72, 0.54]} material={finishes.ribbon}>
        <boxGeometry args={[1.5, 0.42, 0.012]} />
      </mesh>
      {[
        [-2.5, 2.05],
        [2.5, 2.05],
        [-2.5, -2.05],
        [2.5, -2.05],
        [2.35, 0.7],
        [2.35, -0.7],
      ].map(([x, y]) => (
        <Fastener key={`${x},${y}`} position={[x, y, 0.55]} radius={0.12} slotAngle={x + y} />
      ))}
    </group>
  )
}
