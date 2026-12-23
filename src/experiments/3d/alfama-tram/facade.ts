export const WINDOW_SIZES = {
  sash: { width: 1.05, height: 1.55 },
  french: { width: 1.05, height: 2.25 },
  attic: { width: 0.8, height: 0.95 },
}
export const DOOR_SIZE = { width: 1.25, height: 2.6 }
export type WindowKind = keyof typeof WINDOW_SIZES

export const GROUND_STOREY = 3.35
export const STOREY = 2.95
const SHUTTER_ROOM = 2.35
const BALCONY_WIDTH = 1.72

export type FloorKind = 'balconies' | 'windows' | 'shutters' | 'longBalcony'
export type RoofKind = 'gable' | 'hip' | 'terrace'
export type TileFinish =
  | 'cobaltRosette'
  | 'greenLozenge'
  | 'diamondPoint'
  | 'linkedRings'
  | 'crimsonLeaf'
  | 'honeyStar'
  | 'seaWave'
  | 'inkGarland'

export interface HouseDesign {
  width: number
  depth: number
  bays: number
  doorBay: number
  floors: FloorKind[]
  tiles?: TileFinish
  wall: string
  side: string
  trim: string
  roof?: RoofKind
  hasDormer?: boolean
  hasLantern?: boolean
  hasLaundry?: boolean
  chimneyShare?: number
  sideWindowFloors?: number
  rightWindowFloors?: number
  rearDoorLevel?: number
  isDistant?: boolean
  openWindow?: number
}

export interface FacadeWindow {
  kind: WindowKind
  x: number
  y: number
  hasShutters: boolean
}

export interface FacadeLayout {
  height: number
  bayWidth: number
  doorX: number
  windows: FacadeWindow[]
  balconies: { x: number; y: number; width: number }[]
}

export function storeyLevel(floor: number) {
  return GROUND_STOREY + floor * STOREY
}

export function facadeHeight(floors: number) {
  return storeyLevel(floors) + 0.1
}

export function layOutFacade({ width, bays, doorBay, floors }: HouseDesign): FacadeLayout {
  const bayWidth = (width - 0.5) / bays
  const bayCenters = Array.from({ length: bays }, (_, bay) => (bay - (bays - 1) / 2) * bayWidth)
  const windows: FacadeWindow[] = bayCenters
    .filter((_, bay) => bay !== doorBay)
    .map(x => ({ kind: 'sash', x, y: 1.02, hasShutters: false }))
  const balconies: FacadeLayout['balconies'] = []
  floors.forEach((floor, index) => {
    const level = storeyLevel(index)
    const hasBalcony = floor === 'balconies' || floor === 'longBalcony'
    for (const x of bayCenters) {
      if (hasBalcony) windows.push({ kind: 'french', x, y: level + 0.08, hasShutters: false })
      else windows.push({ kind: 'sash', x, y: level + 0.82, hasShutters: floor === 'shutters' && bayWidth > SHUTTER_ROOM })
      if (floor === 'balconies') balconies.push({ x, y: level + 0.06, width: Math.min(BALCONY_WIDTH, bayWidth - 0.08) })
    }
    if (floor === 'longBalcony') balconies.push({ x: 0, y: level + 0.06, width: width - 0.7 })
  })
  return { height: facadeHeight(floors.length), bayWidth, doorX: bayCenters[doorBay], windows, balconies }
}
