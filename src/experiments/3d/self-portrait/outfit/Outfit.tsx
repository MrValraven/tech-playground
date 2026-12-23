import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { BufferGeometry, Group } from 'three'
import { createCreaseTexture, createWeaveTexture } from '../../../../components/portrait/cloth/fabricTextures'
import { createGarmentGeometry } from '../../../../components/portrait/cloth/garmentGeometry'
import { CREASE_SIZE } from '../../../../components/portrait/cloth/linenCreases'
import { createSkinGeometry } from '../../../../components/portrait/skin/skinGeometry'
import type { OutfitName } from '../figure/palette'
import type { GarmentName } from './cloth/tailoring'
import { createClothesMaterials } from './clothesMaterials'
import type { SurfaceName } from './clothesMaterials'
import type { TailoredClothes } from './outfitWorker'

interface GarmentPlace {
  name: GarmentName
  surface: SurfaceName
}

const OUTFIT_GARMENTS: Record<OutfitName, readonly GarmentPlace[]> = {
  shirt: [
    { name: 'shirt', surface: 'shirt' },
    { name: 'collar', surface: 'shirt' },
    { name: 'placket', surface: 'shirt' },
    { name: 'buttons', surface: 'trinket' },
  ],
  mesh: [
    { name: 'tank', surface: 'tank' },
    { name: 'binding', surface: 'tank' },
    { name: 'waistband', surface: 'trousers' },
    { name: 'belt', surface: 'belt' },
    { name: 'buckle', surface: 'trinket' },
  ],
}

const SHARED_GARMENTS: readonly GarmentPlace[] = [{ name: 'trousers', surface: 'trousers' }]

function createWardrobe({ garments, forearms, creases: creasePixels }: TailoredClothes) {
  const weave = createWeaveTexture()
  const creases = createCreaseTexture(creasePixels, CREASE_SIZE)
  const materials = createClothesMaterials(weave, creases)
  const geometries = Object.fromEntries(
    Object.entries(garments).map(([name, garment]) => [name, createGarmentGeometry(garment)]),
  ) as Record<GarmentName, BufferGeometry>
  const forearmGeometry = createSkinGeometry({ ...forearms, growth: new Float32Array(forearms.points.length / 3) })
  const dispose = () => {
    for (const asset of [weave, creases, materials, forearmGeometry, ...Object.values(geometries)]) asset.dispose()
  }
  return { materials, geometries, forearmGeometry, dispose }
}

type Wardrobe = ReturnType<typeof createWardrobe>

const DRAWN_BEFORE_SKIN = -1

function Garment({ wardrobe, name, surface }: GarmentPlace & { wardrobe: Wardrobe }) {
  const { surfaces, depth, anchoredDepth } = wardrobe.materials
  return (
    <mesh
      name={`outfit-${name}`}
      castShadow
      receiveShadow
      renderOrder={DRAWN_BEFORE_SKIN}
      frustumCulled={false}
      geometry={wardrobe.geometries[name]}
      material={surfaces[surface]}
      customDepthMaterial={surface === 'trinket' ? anchoredDepth : depth}
    />
  )
}

interface OutfitProps {
  garments: TailoredClothes
  outfit: OutfitName
}

export default function Outfit({ garments, outfit }: OutfitProps) {
  const wardrobe = useMemo(() => createWardrobe(garments), [garments])
  const get = useThree(state => state.get)
  const groupRef = useRef<Group>(null)

  useEffect(() => wardrobe.dispose, [wardrobe])

  useEffect(() => {
    const { gl, camera, scene } = get()
    if (groupRef.current) void gl.compileAsync(groupRef.current, camera, scene)
  }, [get, wardrobe])

  return (
    <group ref={groupRef} name="outfit-ready">
      {SHARED_GARMENTS.map(place => (
        <Garment key={place.name} wardrobe={wardrobe} {...place} />
      ))}
      {Object.entries(OUTFIT_GARMENTS).map(([outfitName, places]) => (
        <group key={outfitName} name={`outfit-${outfitName}`} visible={outfitName === outfit}>
          {places.map(place => (
            <Garment key={place.name} wardrobe={wardrobe} {...place} />
          ))}
        </group>
      ))}
      <mesh
        name="outfit-forearms"
        visible={outfit === 'mesh'}
        castShadow
        receiveShadow
        frustumCulled={false}
        geometry={wardrobe.forearmGeometry}
        material={wardrobe.materials.forearms.surface}
        customDepthMaterial={wardrobe.materials.forearms.depth}
      />
    </group>
  )
}
