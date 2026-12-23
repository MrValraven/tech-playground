import type { Mesh } from 'three'
import { buildCityBlock } from '../../../alfama-tram/cityPlan'
import { finishes } from '../../../alfama-tram/finishes'
import { bakeLanternLight } from '../../../alfama-tram/lanternLight'
import { clothMaterial, clothShadowMaterial } from '../../../alfama-tram/laundry'
import { pieceDefinitions } from '../../../alfama-tram/pieces'
import { pieceChunks, wallChunks } from './chunkSizes'
import { createPieceChunks } from './pieceChunks'
import { createWallChunks } from './wallChunks'

export const LANTERN_STRENGTH = 30
const FLOODLIGHT_STRENGTH = 42
const LAUNDRY_REACH = 0.8
const UNSHADED_FINISHES = new Set(['mortar', 'border', 'waves', 'lampGlass', 'cobbleGround', 'water', 'steel'])

export function buildStreets() {
  const { parts, pieces, laundry, lanterns, floodlights } = buildCityBlock()
  const meshes: Mesh[] = [
    ...parts.map(({ finish, geometry }) =>
      createWallChunks(geometry, { name: finish, material: finishes[finish], hasShadow: !UNSHADED_FINISHES.has(finish), size: wallChunks })
    ),
    ...pieces.map(({ piece, batch }) => {
      const { geometry, finish, hasShadow } = pieceDefinitions[piece]
      return createPieceChunks(batch, { name: piece, geometry, material: finishes[finish], hasShadow, size: pieceChunks })
    }),
    createWallChunks(laundry, {
      name: 'laundry',
      material: clothMaterial,
      shadowMaterial: clothShadowMaterial,
      hasShadow: true,
      size: wallChunks,
      padding: LAUNDRY_REACH,
    }),
  ]
  return {
    meshes,
    glowSpots: lanterns.map(({ position }) => position),
    lamps: lanterns.filter(({ isRealLight }) => isRealLight).map(({ position }) => position),
    lanternVolume: bakeLanternLight([
      ...lanterns.filter(({ isRealLight }) => !isRealLight).map(({ position }) => ({ position, strength: LANTERN_STRENGTH })),
      ...floodlights.map(position => ({ position, strength: FLOODLIGHT_STRENGTH })),
    ]),
  }
}
