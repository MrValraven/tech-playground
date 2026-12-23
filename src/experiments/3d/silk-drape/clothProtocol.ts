import type { FabricName } from './fabrics'
import type { FormName } from './formFields'

export type ClothCommand =
  | { type: 'form'; form: FormName }
  | { type: 'fabric'; fabric: FabricName }
  | { type: 'wind'; strength: number }
  | { type: 'drop' }
  | { type: 'grab'; point: number }
  | { type: 'pull'; x: number; y: number; z: number }
  | { type: 'release' }
  | { type: 'advance'; elapsed: number; buffer: ArrayBuffer }

export interface ClothFrame {
  buffer: ArrayBuffer
  hasMoved: boolean
}
