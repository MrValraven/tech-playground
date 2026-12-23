import { useEffect, useMemo } from 'react'
import { BoxGeometry } from 'three'
import { createCenteredHole, createCenteredShape, createRibbonGeometry, createSlabGeometry } from './bodyGeometry'
import Fastener from './Fastener'
import { createCoatedGlass, createSensorMaterial, finishes } from './finishes'
import InstancedParts from './InstancedParts'
import type { PartPlacement } from './InstancedParts'

const padPlacements = Array.from({ length: 60 }, (_, pad): PartPlacement => {
  const column = pad % 30
  return { position: [(column - 14.5) * 0.128, pad < 30 ? 1.4 : -1.4, 0.005] }
})

function createSensorGeometries() {
  const plate = createCenteredShape(5.2, 4.3, 0.3)
  ;[
    [-2.05, 1.86],
    [2.05, 1.86],
  ].forEach(([x, y]) => plate.holes.push(createCenteredHole(0.7, 0.16, 0.08, x, y)))
  return {
    plate: createSlabGeometry(plate, -0.36, -0.24, 0.03, 1),
    package: createSlabGeometry(createCenteredShape(4.3, 3.15, 0.14), -0.25, -0.01, 0.04, 1),
    ribbon: createRibbonGeometry(
      [
        [-1.95, -0.37],
        [-2.2, -0.37],
        [-2.3, -0.42],
        [-2.32, -0.5],
        [-2.26, -0.57],
        [-2.1, -0.59],
        [-1.2, -0.59],
      ],
      1.9
    ),
    pad: new BoxGeometry(0.075, 0.13, 0.02),
  }
}

export default function SensorUnit() {
  const geometries = useMemo(() => createSensorGeometries(), [])
  const materials = useMemo(
    () => ({ sensor: createSensorMaterial(), coverGlass: createCoatedGlass('#6ad8ff', '#06121a', 0.02) }),
    []
  )

  useEffect(
    () => () => {
      materials.sensor.dispose()
      materials.coverGlass.dispose()
    },
    [materials]
  )

  return (
    <group>
      <mesh castShadow receiveShadow geometry={geometries.plate} material={finishes.satinSteel} />
      <mesh castShadow receiveShadow geometry={geometries.package} material={finishes.chipBlack} />
      <InstancedParts geometry={geometries.pad} material={finishes.gold} placements={padPlacements} />
      <mesh position-z={0.004} material={materials.sensor}>
        <planeGeometry args={[3.6, 2.4]} />
      </mesh>
      <mesh position-z={0.05} material={materials.coverGlass} renderOrder={1}>
        <planeGeometry args={[3.75, 2.55]} />
      </mesh>
      <mesh castShadow geometry={geometries.ribbon} material={finishes.ribbon} />
      {[
        [-2.35, 1.4],
        [2.35, 1.4],
        [-2.35, -1.75],
        [2.35, -1.75],
      ].map(([x, y]) => (
        <group key={`${x},${y}`} position={[x, y, 0]}>
          <mesh castShadow rotation-x={Math.PI / 2} position-z={-0.16} material={finishes.brass}>
            <cylinderGeometry args={[0.15, 0.15, 0.18, 28]} />
          </mesh>
          <Fastener position={[0, 0, -0.04]} radius={0.12} slotAngle={x} />
        </group>
      ))}
    </group>
  )
}
