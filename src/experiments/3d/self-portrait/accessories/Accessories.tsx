import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { createContactShadeMaterial } from '../../../../components/portrait/jewellery/contactShadeMaterial'
import { createChainMesh, createMetalGeometry, createShadeGeometry } from '../../../../components/portrait/jewellery/jewelGeometry'
import { createMetalMaterials, createMetalSheen } from '../../../../components/portrait/jewellery/metalMaterial'
import type { MetalSheen } from '../../../../components/portrait/jewellery/metalMaterial'
import type { MetalName } from '../figure/palette'
import { FRAME_TONES, JEWEL_TONES } from './accessoryTones'
import type { MadeAccessories } from './accessoryWorker'
import { createLensGeometry, createLensMaterial } from './lensMaterial'

function createAccessoryMaterials(jewelSheen: MetalSheen, frameSheen: MetalSheen) {
  const jewel = createMetalMaterials('worn', jewelSheen)
  const { surface: frame, depth: unusedFrameDepth } = createMetalMaterials('worn', frameSheen)
  unusedFrameDepth.dispose()
  return {
    jewel: jewel.surface,
    jewelDepth: jewel.depth,
    frame,
    lens: createLensMaterial(),
    contactShade: createContactShadeMaterial(),
  }
}

type AccessoryMaterials = ReturnType<typeof createAccessoryMaterials>

function mountAccessories(made: MadeAccessories, materials: AccessoryMaterials) {
  return {
    frame: createMetalGeometry(made.frame),
    lenses: createLensGeometry(made.lenses),
    glassesShade: createShadeGeometry(made.glassesShade),
    piercings: createMetalGeometry(made.piercings),
    chainShade: createShadeGeometry(made.chainShade),
    piercingShade: createShadeGeometry(made.piercingShade),
    chains: made.chains.map(chain => createChainMesh(chain, materials.jewel, materials.jewelDepth)),
  }
}

type MountedAccessories = ReturnType<typeof mountAccessories>

function disposeAccessories({ chains, ...geometries }: MountedAccessories) {
  for (const geometry of Object.values(geometries)) geometry.dispose()
  for (const chain of chains) {
    chain.geometry.dispose()
    chain.dispose()
  }
}

interface AccessoriesProps {
  made: MadeAccessories
  metal: MetalName
  hasGlasses: boolean
}

export default function Accessories({ made, metal, hasGlasses }: AccessoriesProps) {
  const [jewelSheen] = useState(() => createMetalSheen(JEWEL_TONES[metal]))
  const [frameSheen] = useState(() => createMetalSheen(FRAME_TONES[metal]))
  const materials = useMemo(() => createAccessoryMaterials(jewelSheen, frameSheen), [jewelSheen, frameSheen])
  const mounted = useMemo(() => mountAccessories(made, materials), [made, materials])

  useEffect(() => () => Object.values(materials).forEach(material => material.dispose()), [materials])
  useEffect(() => () => disposeAccessories(mounted), [mounted])

  useFrame((_, delta) => {
    jewelSheen.approach(JEWEL_TONES[metal], delta)
    frameSheen.approach(FRAME_TONES[metal], delta)
  })

  return (
    <group name="accessories-ready">
      <group name="glasses" visible={hasGlasses}>
        <mesh receiveShadow frustumCulled={false} geometry={mounted.frame} material={materials.frame} />
        <mesh frustumCulled={false} renderOrder={1} geometry={mounted.glassesShade} material={materials.contactShade} />
        <mesh frustumCulled={false} renderOrder={4} geometry={mounted.lenses} material={materials.lens} />
      </group>
      <mesh
        castShadow
        receiveShadow
        frustumCulled={false}
        geometry={mounted.piercings}
        material={materials.jewel}
        customDepthMaterial={materials.jewelDepth}
      />
      <mesh frustumCulled={false} renderOrder={1} geometry={mounted.chainShade} material={materials.contactShade} />
      <mesh frustumCulled={false} renderOrder={1} geometry={mounted.piercingShade} material={materials.contactShade} />
      {mounted.chains.map(chain => (
        <primitive key={chain.uuid} object={chain} />
      ))}
    </group>
  )
}
