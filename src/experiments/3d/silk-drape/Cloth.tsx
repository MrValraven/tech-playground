import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import { createHemGeometry, createSheetGeometry } from './clothGeometry'
import type { ClothSession } from './clothSession'
import { approachFabricLook, createFabricMaterials, switchPattern } from './fabricMaterial'
import { createPatternTexture, createWeaveTexture } from './fabricPatterns'
import { FABRIC_LOOKS } from './fabrics'
import type { FabricName } from './fabrics'
import type { FormName } from './formFields'
import { KEY_LIGHT_POSITION } from './galleryLight'
import { useClothGrab } from './useClothGrab'

interface ClothProps {
  session: ClothSession
  fabric: FabricName
  form: FormName
}

function createClothAssets(session: ClothSession, fabric: FabricName) {
  const patterns = {
    silk: createPatternTexture('silk'),
    linen: createPatternTexture('linen'),
    velvet: createPatternTexture('velvet'),
  }
  const weave = createWeaveTexture()
  return {
    patterns,
    weave,
    sheetGeometry: createSheetGeometry(),
    hemGeometry: createHemGeometry(),
    materials: createFabricMaterials({
      clothPoints: session.pointTexture,
      weave,
      pattern: patterns[fabric],
      fabric,
      keyPosition: KEY_LIGHT_POSITION,
    }),
  }
}

export default function Cloth({ session, fabric, form }: ClothProps) {
  const [startFabric] = useState(fabric)
  const assets = useMemo(() => createClothAssets(session, startFabric), [session, startFabric])
  const { materials, sheetGeometry, hemGeometry } = assets

  useClothGrab(session, form)

  useEffect(
    () => () => {
      Object.values(assets.patterns).forEach(pattern => pattern.dispose())
      assets.weave.dispose()
      assets.sheetGeometry.dispose()
      assets.hemGeometry.dispose()
      const { sheet, hem, sheetDepth, hemDepth } = assets.materials
      for (const material of [sheet, hem, sheetDepth, hemDepth]) material.dispose()
    },
    [assets],
  )

  useEffect(() => switchPattern(assets.materials, assets.patterns[fabric]), [assets, fabric])

  useFrame((_, elapsed) => {
    const frameTime = Math.min(elapsed, 0.1)
    session.advance(frameTime)
    approachFabricLook(materials, FABRIC_LOOKS[fabric], 1 - Math.exp(-5 * frameTime))
  })

  return (
    <>
      <mesh
        castShadow
        receiveShadow
        frustumCulled={false}
        geometry={sheetGeometry}
        material={materials.sheet}
        customDepthMaterial={materials.sheetDepth}
      />
      <mesh
        castShadow
        receiveShadow
        frustumCulled={false}
        geometry={hemGeometry}
        material={materials.hem}
        customDepthMaterial={materials.hemDepth}
      />
    </>
  )
}
