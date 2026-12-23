export const STAGE_PALETTE = {
  background: '#1d2a2c',
  ink: '#f4e9da',
  accent: '#e0784a',
} as const

export type OutfitName = 'cutouts' | 'garden' | 'smock'

export const OUTFIT_CHOICES = [
  { value: 'cutouts', label: 'Cut-outs' },
  { value: 'garden', label: 'Night garden' },
  { value: 'smock', label: 'Studio smock' },
] as const

export const METAL_CHOICES = [
  { value: 'gold', label: 'Gold' },
  { value: 'silver', label: 'Silver' },
  { value: 'copper', label: 'Copper' },
] as const
