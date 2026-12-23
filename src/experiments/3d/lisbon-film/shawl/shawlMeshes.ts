import { Group, Mesh } from 'three'
import type { Vector3 } from 'three'
import { createEmbroideryTextures } from './embroidery/embroideryTextures'
import type { FringeChains } from './fringe/fringeChains'
import { createFringeGeometry } from './fringe/fringeGeometry'
import { createFringeMaterials } from './fringe/fringeMaterial'
import { FringeTexture } from './fringe/fringeTexture'
import { ClothSurface, FINE_PART, SHADOW_PART } from './surface/clothSurface'
import { castLighterShadow } from './surface/lighterShadow'
import { createWoolMaterial } from './surface/woolMaterial'

export function createShawlMeshes() {
  const embroidery = createEmbroideryTextures()
  const wool = createWoolMaterial(embroidery, 0.25)
  const foldedWool = createWoolMaterial(embroidery, 0, true)
  const surface = new ClothSurface()
  const cloth = new Mesh(surface.geometry, wool)
  const fringeTexture = new FringeTexture()
  const { silk, shadow, watchPixels, dispose: disposeFringe } = createFringeMaterials(fringeTexture)
  const strands = createFringeGeometry()
  const fringe = new Mesh(strands.geometry, silk)
  castLighterShadow(cloth, FINE_PART, SHADOW_PART)
  castLighterShadow(fringe, strands.seen, strands.cast)
  fringe.customDepthMaterial = shadow
  watchPixels(fringe)
  const group = new Group()
  for (const mesh of [cloth, fringe]) {
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    group.add(mesh)
  }

  return {
    group,
    cloth,
    foldedWool,
    showCloth: (grid: Float64Array) => surface.upload(grid),
    showFringe(grid: Float64Array, roots: Float64Array, chains: FringeChains, lead: number, shownSides = 4) {
      fringeTexture.upload(grid, roots, chains, lead, shownSides)
    },
    enlarge(scale: number, middle: Vector3) {
      group.scale.setScalar(scale)
      group.position.copy(middle).multiplyScalar(1 - scale)
    },
    dispose() {
      surface.dispose()
      fringe.geometry.dispose()
      disposeFringe()
      wool.dispose()
      foldedWool.dispose()
      fringeTexture.dispose()
      embroidery.color.dispose()
      embroidery.relief.dispose()
    },
  }
}
