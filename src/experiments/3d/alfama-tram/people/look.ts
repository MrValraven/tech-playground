import type { FabricName } from './figureMesh'

export type HairStyle =
  | 'cropped'
  | 'short'
  | 'swept'
  | 'bob'
  | 'long'
  | 'bun'
  | 'ponytail'
  | 'pigtails'
  | 'curls'
  | 'afro'
  | 'receding'
  | 'shaved'

export type HeadwearKind = 'flatCap' | 'strawHat' | 'sunHat' | 'beanie' | 'cap' | 'headscarf' | 'hijab' | 'turban' | 'chefHat'
export type BagKind = 'tote' | 'crossbody' | 'backpack' | 'basket'
export type HeldKind = 'cup' | 'phone' | 'tongs' | 'camera' | 'flowers' | 'iceCream'

export interface Cloth {
  color: string
  trim?: string
  fabric?: FabricName
}

export interface Look {
  skin: string
  lips: string
  hair: { style: HairStyle; color: string }
  brows: string
  top: Cloth & { sleeves: 'none' | 'short' | 'long'; isLoose: boolean }
  coat?: Cloth & { hem: number }
  lower: Cloth & { kind: 'trousers' | 'shorts' | 'skirt'; hem: number }
  shoes: { color: string; sole: string }
  apron?: string
  scarf?: Cloth
  headwear?: Cloth & { kind: HeadwearKind }
  bag?: Cloth & { kind: BagKind }
  held?: HeldKind
  umbrella?: Cloth
  hasGlasses: boolean
  beard?: 'full' | 'moustache'
}
