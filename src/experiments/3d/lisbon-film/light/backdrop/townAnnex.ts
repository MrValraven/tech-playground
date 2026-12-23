import { Vector3 } from 'three'
import { layOutFacade } from '../../../alfama-tram/facade'
import type { FinishName } from '../../../alfama-tram/finishes'
import { createDistrict } from '../../../alfama-tram/district'
import type { District } from '../../../alfama-tram/district'
import { placeAt } from '../../../alfama-tram/geometryKit'
import type { PieceBatch } from '../../../alfama-tram/geometryKit'
import { createHouseDesigner, fillRow } from '../../../alfama-tram/houseDesigns'
import { buildHouse } from '../../../alfama-tram/houses'
import { pieceDefinitions } from '../../../alfama-tram/pieces'
import type { PieceName } from '../../../alfama-tram/pieces'
import { createRandom, pickFrom, randomBetween } from '../../../alfama-tram/random'
import { PAVEMENT_LIFT, RAIL_OFFSET, streetFrame } from '../../../alfama-tram/terrain'
import { ANNEX_LENGTH } from './townHouses'
import type { TownHouse } from './townHouses'
import { townHeight, townX, trackDepth } from './townPlan'
import type { TownSide } from './townPlan'

const DOOR_STEP = 0.14
const START = 0.12
const COBBLE_SPACING = 0.2
const COBBLE_FADE = 5
const COBBLE_COLORS = ['#7d7a75', '#8b8781', '#6c6a67', '#98928a', '#757069', '#878a8c', '#a09a90'] as const

const calmPaints: Record<string, string> = {
  '#c96f55': '#e2b48e',
  '#b9563f': '#d8c08c',
  '#dd8a7c': '#e8c4ae',
  '#7c2a24': '#2f5f86',
  '#6b4126': '#24563f',
}
const calmed = (paint: string) => calmPaints[paint] ?? paint

export interface AnnexInstances {
  finish: FinishName
  piece: PieceName
  batch: PieceBatch
}

interface AnnexRow {
  front: number
  depth: number
  floors: readonly number[]
  lift: number
  hasRearDoor: boolean
}

const rowsOf = (side: TownSide): AnnexRow[] => [
  { front: trackDepth(side) - 3.5, depth: 5.5, floors: [2, 3, 2, 2], lift: PAVEMENT_LIFT, hasRearDoor: false },
  side === -1 ? { front: 8.8, depth: 5, floors: [2, 1, 2, 2], lift: 0, hasRearDoor: true } : { front: 8.2, depth: 5.15, floors: [3, 2, 3, 2], lift: 0, hasRearDoor: true },
  { front: 20.6, depth: 5.6, floors: [1, 2, 2, 3], lift: 0, hasRearDoor: false },
]

function scatterLastCobbles({ pieces, random }: District) {
  for (const side of [-1, 1] as const) {
    for (let row = 0; row < COBBLE_FADE / COBBLE_SPACING; row++) {
      const beyond = (row + 0.5) * COBBLE_SPACING
      for (let lane = -10; lane <= 10; lane++) {
        const lateral = (lane + (row % 2) * 0.5) * COBBLE_SPACING
        if (Math.abs(Math.abs(lateral) - RAIL_OFFSET) < 0.09 || random() < beyond / COBBLE_FADE) continue
        const cobble = streetFrame(townX(side, beyond), lateral, randomBetween(random, -0.012, 0.008))
        cobble.scale(new Vector3(randomBetween(random, 0.172, 0.19), 0.12, randomBetween(random, 0.172, 0.19)))
        pieces.place('cobble', cobble, pickFrom(random, COBBLE_COLORS))
      }
    }
  }
}

export function buildAnnex() {
  const district = createDistrict(1147)
  const designHouse = createHouseDesigner(510)
  const random = createRandom(28)
  const footprints: TownHouse[] = []
  scatterLastCobbles(district)
  for (const side of [-1, 1] as const) {
    for (const { front, depth, floors, lift, hasRearDoor } of rowsOf(side)) {
      fillRow(random, START, ANNEX_LENGTH, 3.9, 5.6).forEach(({ center, width }, plot) => {
        const x = townX(side, center)
        const base = townHeight(x, front + 0.6) + lift
        const design = designHouse({
          width,
          depth,
          floors: floors[plot % floors.length],
          tileShare: 0.4,
          isDistant: true,
          rearDoorLevel: hasRearDoor ? townHeight(x, trackDepth(side)) + PAVEMENT_LIFT - base : undefined,
        })
        const isLongBalcony = design.floors.indexOf('longBalcony')
        if (isLongBalcony >= 0) design.floors[isLongBalcony] = 'windows'
        Object.assign(design, { wall: calmed(design.wall), trim: calmed(design.trim), tiles: design.tiles === 'crimsonLeaf' ? 'seaWave' : design.tiles })
        const level = townHeight(x + layOutFacade(design).doorX, front + 0.6) + lift + DOOR_STEP
        buildHouse(district, placeAt(x, level, front), { ...design, sideWindowFloors: 0, rightWindowFloors: 0 })
        footprints.push({ x, y: level, z: front, turn: 0, width, depth, height: layOutFacade(design).height, hip: 0, wall: design.wall, seed: 0 })
      })
    }
  }
  const instances: AnnexInstances[] = district.pieces.build().map(({ piece, batch }) => ({ piece, batch, finish: pieceDefinitions[piece].finish }))
  return { parts: district.parts, instances, footprints }
}
