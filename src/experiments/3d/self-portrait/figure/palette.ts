export const STAGE_PALETTE = {
  background: '#20232b',
  ink: '#f3ece2',
  accent: '#b79be0',
} as const

export type OutfitName = 'shirt' | 'mesh'
export type MetalName = 'silver' | 'gold' | 'black'
export type GlassesChoice = 'on' | 'off'

export const OUTFIT_CHOICES = [
  { value: 'shirt', label: 'Cream shirt' },
  { value: 'mesh', label: 'Black tank' },
] as const

export const METAL_CHOICES = [
  { value: 'silver', label: 'Silver' },
  { value: 'gold', label: 'Gold' },
  { value: 'black', label: 'Black' },
] as const

export const GLASSES_CHOICES = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
] as const
