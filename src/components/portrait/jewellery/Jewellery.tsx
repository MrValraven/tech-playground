import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import type { BufferGeometry, InstancedMesh } from 'three'
import { createContactShadeMaterial } from './contactShadeMaterial'
import { createGlazeMaterial } from './glazeMaterial'
import HangingEarring from './HangingEarring'
import type { TierGeometries } from './HangingEarring'
import { createChainMesh, createGlazeGeometry, createMetalGeometry, createShadeGeometry } from './jewelGeometry'
import type { EarringDrop, ForgedJewellery } from './jewelMeshes'
import { createMetalMaterials, createMetalSheen } from './metalMaterial'
import type { MetalSheen, MetalTone } from './metalMaterial'

function createJewelMaterials(sheen: MetalSheen) {
  const worn = createMetalMaterials('worn', sheen)
  const hanging = createMetalMaterials('hanging', sheen)
  return {
    wornMetal: worn.surface,
    wornDepth: worn.depth,
    hangingMetal: hanging.surface,
    hangingDepth: hanging.depth,
    wornGlaze: createGlazeMaterial('worn'),
    hangingGlaze: createGlazeMaterial('hanging'),
    contactShade: createContactShadeMaterial(),
  }
}

type JewelMaterials = ReturnType<typeof createJewelMaterials>

interface MountedJewels {
  metal: BufferGeometry
  glaze: BufferGeometry | null
  shade: BufferGeometry
  chains: InstancedMesh[]
  drops: EarringDrop[]
  tierGeometries: TierGeometries[][]
}

function mountJewels(forged: ForgedJewellery, materials: JewelMaterials): MountedJewels {
  return {
    metal: createMetalGeometry(forged.metal),
    glaze: forged.glaze && createGlazeGeometry(forged.glaze),
    shade: createShadeGeometry(forged.shade),
    chains: forged.chains.map(chain => createChainMesh(chain, materials.wornMetal, materials.wornDepth)),
    drops: forged.drops,
    tierGeometries: forged.drops.map(drop =>
      drop.tiers.map(tier => ({
        metal: createMetalGeometry(tier.metal),
        glaze: tier.glaze && createGlazeGeometry(tier.glaze),
      })),
    ),
  }
}

function disposeJewels({ metal, glaze, shade, chains, tierGeometries }: MountedJewels) {
  for (const geometry of [metal, glaze, shade]) geometry?.dispose()
  for (const chain of chains) {
    chain.geometry.dispose()
    chain.dispose()
  }
  for (const tier of tierGeometries.flat()) {
    tier.metal.dispose()
    tier.glaze?.dispose()
  }
}

interface JewelleryProps {
  forged: ForgedJewellery
  metal: MetalTone
}

export default function Jewellery({ forged, metal }: JewelleryProps) {
  const [sheen] = useState(() => createMetalSheen(metal))
  const materials = useMemo(() => createJewelMaterials(sheen), [sheen])
  const jewels = useMemo(() => mountJewels(forged, materials), [forged, materials])

  useEffect(() => () => Object.values(materials).forEach(material => material.dispose()), [materials])
  useEffect(() => () => disposeJewels(jewels), [jewels])

  useFrame((_, delta) => sheen.approach(metal, delta))

  return (
    <group name="jewellery-ready">
      <mesh
        castShadow
        receiveShadow
        frustumCulled={false}
        geometry={jewels.metal}
        material={materials.wornMetal}
        customDepthMaterial={materials.wornDepth}
      />
      {jewels.glaze && (
        <mesh
          castShadow
          receiveShadow
          frustumCulled={false}
          geometry={jewels.glaze}
          material={materials.wornGlaze}
          customDepthMaterial={materials.wornDepth}
        />
      )}
      <mesh frustumCulled={false} renderOrder={1} geometry={jewels.shade} material={materials.contactShade} />
      {jewels.chains.map(chain => (
        <primitive key={chain.uuid} object={chain} />
      ))}
      {jewels.drops.map((drop, index) => (
        <HangingEarring
          key={drop.facing}
          drop={drop}
          geometries={jewels.tierGeometries[index]}
          metal={materials.hangingMetal}
          glaze={materials.hangingGlaze}
        />
      ))}
    </group>
  )
}
