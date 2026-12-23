import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { BufferGeometry } from 'three'
import { createBlankTexture, createCreaseTexture, createPrintTexture, createWeaveTexture } from '../../../../components/portrait/cloth/fabricTextures'
import { createGarmentGeometry } from '../../../../components/portrait/cloth/garmentGeometry'
import { CREASE_SIZE } from '../../../../components/portrait/cloth/linenCreases'
import type { OutfitName } from '../figure/palette'
import type { TailoredOutfit } from './cloth/tailoring'
import { createFabricMaterials } from './fabricMaterial'
import { PRINT_SIZE } from './prints/printCanvas'
import type { PaintedPrints } from './printWorker'

const BLEND_SPEED = 5

type Wardrobe = Record<keyof TailoredOutfit, BufferGeometry>

const GARMENTS = [
  { name: 'coat', surface: 'coat' },
  { name: 'pockets', surface: 'coat' },
  { name: 'top', surface: 'top' },
  { name: 'trousers', surface: 'trousers' },
  { name: 'waistband', surface: 'trousers' },
  { name: 'belt', surface: 'belt' },
  { name: 'brushes', surface: 'trinket' },
  { name: 'buckle', surface: 'trinket' },
] as const

function createWardrobe(garments: TailoredOutfit) {
  return Object.fromEntries(
    Object.entries(garments).map(([name, garment]) => [name, createGarmentGeometry(garment)]),
  ) as Wardrobe
}

function createOutfitAssets(garments: TailoredOutfit, painted: PaintedPrints) {
  const blank = createBlankTexture()
  const weave = createWeaveTexture()
  const creases = createCreaseTexture(painted.creases, CREASE_SIZE)
  const prints = {
    cutouts: createPrintTexture(painted.cutouts, PRINT_SIZE),
    garden: createPrintTexture(painted.garden, PRINT_SIZE),
    smock: createPrintTexture(painted.smock, PRINT_SIZE),
  }
  const materials = createFabricMaterials(blank, weave, 'cutouts')
  materials.setCreases(creases)
  return { blank, weave, creases, prints, materials, wardrobe: createWardrobe(garments) }
}

interface OutfitProps {
  garments: TailoredOutfit
  prints: PaintedPrints
  outfit: OutfitName
}

export default function Outfit({ garments, prints, outfit }: OutfitProps) {
  const gl = useThree(state => state.gl)
  const assets = useMemo(() => createOutfitAssets(garments, prints), [garments, prints])
  const isDressedRef = useRef(false)

  useEffect(() => () => {
    assets.blank.dispose()
    assets.weave.dispose()
    assets.creases.dispose()
    assets.materials.dispose()
    Object.values(assets.prints).forEach(print => print.dispose())
    Object.values(assets.wardrobe).forEach(geometry => geometry.dispose())
  }, [assets])

  useEffect(() => Object.values(assets.prints).forEach(print => gl.initTexture(print)), [gl, assets])

  useFrame((_, delta) => {
    const share = isDressedRef.current ? 1 - Math.exp(-BLEND_SPEED * Math.min(delta, 0.05)) : 1
    assets.materials.approach(outfit, assets.prints, share)
    isDressedRef.current = true
  })

  const { surfaces, depth, anchoredDepth } = assets.materials
  return (
    <group name="outfit-ready">
      {GARMENTS.map(({ name, surface }) => (
        <mesh
          key={name}
          castShadow
          receiveShadow
          frustumCulled={false}
          geometry={assets.wardrobe[name]}
          material={surfaces[surface]}
          customDepthMaterial={surface === 'trinket' ? anchoredDepth : depth}
        />
      ))}
    </group>
  )
}
