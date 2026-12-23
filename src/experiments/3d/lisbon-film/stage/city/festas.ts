import type { BufferGeometry, Matrix4, Mesh } from 'three'
import { bakePropLamplight } from '../../../alfama-tram/festas/lamplight'
import type { Lamp } from '../../../alfama-tram/festas/lamplight'
import { glassMaterial, paperMaterial, paperShadowMaterial, signMaterial, solidMaterial } from '../../../alfama-tram/festas/materials'
import { dressNeighbourhood } from '../../../alfama-tram/festas/plan'
import { propDefinitions } from '../../../alfama-tram/festas/props'
import { pieceChunks, wallChunks } from './chunkSizes'
import { createGlows, createLightPools, createSmoke } from './festaLights'
import { createPieceChunks } from './pieceChunks'
import { createWallChunks } from './wallChunks'

const PAPER_REACH = 1.2

const lightBy = (lamps: Lamp[]) => (geometry: BufferGeometry, matrices: Matrix4[]) => bakePropLamplight(geometry, matrices, lamps)

export function buildFestas() {
  const { sturdy, fine, signs, paper, lightStrings, props, glows, pools, smokes, lamps } = dressNeighbourhood()
  const solid = { material: solidMaterial, size: wallChunks }
  const hanging = { material: paperMaterial, size: wallChunks, padding: PAPER_REACH }
  const meshes: Mesh[] = [
    createWallChunks(sturdy, { ...solid, name: 'festa stands', hasShadow: true }),
    createWallChunks(fine, { ...solid, name: 'festa details', hasShadow: false }),
    createWallChunks(signs, { name: 'festa signs', material: signMaterial, hasShadow: false, size: wallChunks }),
    createWallChunks(paper, { ...hanging, name: 'festa paper', shadowMaterial: paperShadowMaterial, hasShadow: true }),
    createWallChunks(lightStrings, { ...hanging, name: 'light strings', hasShadow: false, isShaded: false }),
    ...props.map(({ piece, batch }) => {
      const { geometry, hasShadow, isGlass } = propDefinitions[piece]
      return createPieceChunks(batch, {
        name: piece,
        geometry,
        dress: lightBy(lamps),
        material: isGlass ? glassMaterial : solidMaterial,
        hasShadow,
        isShaded: !isGlass,
        size: pieceChunks,
      })
    }),
  ]
  return { meshes, lightPools: createLightPools(pools), airborne: [createGlows(glows), createSmoke(smokes)] }
}
