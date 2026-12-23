export const FABRIC = {
  plain: 0,
  knit: 1,
  rib: 2,
  blossom: 3,
  serge: 4,
  flannel: 5,
  poplin: 6,
  silk: 7,
  leather: 8,
  brass: 9,
  stocking: 10,
  rubber: 11,
  skin: 12,
  nail: 13,
} as const

export type FabricName = keyof typeof FABRIC
