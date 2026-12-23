import { useEffect, useMemo } from 'react'
import { InstancedMesh } from 'three'
import { buildCityBlock } from './cityPlan'
import { finishes } from './finishes'
import type { PieceBatch } from './geometryKit'
import LanternGlows from './LanternGlows'
import { bakeLanternLight, lanternLight } from './lanternLight'
import { clothMaterial, clothShadowMaterial } from './laundry'
import { pieceDefinitions } from './pieces'
import type { PieceName } from './pieces'
import StreetLamps from './StreetLamps'

const LANTERN_STRENGTH = 30
const FLOODLIGHT_STRENGTH = 42
const UNSHADED_FINISHES = new Set(['mortar', 'border', 'waves', 'lampGlass', 'cobbleGround', 'water', 'steel'])

function createInstances(piece: PieceName, { matrices, colors }: PieceBatch) {
  const { geometry, finish, hasShadow } = pieceDefinitions[piece]
  const mesh = new InstancedMesh(geometry, finishes[finish], matrices.length)
  matrices.forEach((matrix, index) => {
    mesh.setMatrixAt(index, matrix)
    mesh.setColorAt(index, colors[index])
  })
  mesh.castShadow = hasShadow
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return mesh
}

export default function CityBlock() {
  const { parts, lanterns, glowSpots, laundry, instances, lanternVolume } = useMemo(() => {
    const { pieces, lanterns: hungLanterns, floodlights, ...city } = buildCityBlock()
    return {
      ...city,
      instances: pieces.map(({ piece, batch }) => createInstances(piece, batch)),
      glowSpots: hungLanterns.map(({ position }) => position),
      lanterns: hungLanterns.filter(({ isRealLight }) => isRealLight).map(({ position }) => position),
      lanternVolume: bakeLanternLight([
        ...hungLanterns.filter(({ isRealLight }) => !isRealLight).map(({ position }) => ({ position, strength: LANTERN_STRENGTH })),
        ...floodlights.map(position => ({ position, strength: FLOODLIGHT_STRENGTH })),
      ]),
    }
  }, [])

  useEffect(
    () => () => {
      parts.forEach(({ geometry }) => geometry.dispose())
      instances.forEach(mesh => mesh.dispose())
      laundry.dispose()
    },
    [parts, instances, laundry]
  )

  useEffect(() => {
    lanternLight.volume.value = lanternVolume
    return () => lanternVolume.dispose()
  }, [lanternVolume])

  return (
    <>
      {parts.map(({ finish, geometry }) => (
        <mesh
          key={finish}
          castShadow={!UNSHADED_FINISHES.has(finish)}
          receiveShadow
          geometry={geometry}
          material={finishes[finish]}
        />
      ))}
      {instances.map(mesh => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      <mesh
        castShadow
        receiveShadow
        frustumCulled={false}
        geometry={laundry}
        material={clothMaterial}
        customDepthMaterial={clothShadowMaterial}
      />
      <StreetLamps positions={lanterns} strength={LANTERN_STRENGTH} reach={11} />
      <LanternGlows positions={glowSpots} size={2.2} />
    </>
  )
}
