export type FabricName = 'silk' | 'linen' | 'velvet'

export interface FabricPhysics {
  gravity: number
  shearCompliance: number
  bendCompliance: number
  broadBendCompliance: number
  airGrip: number
  drag: number
  formFriction: number
  floorFriction: number
}

export interface FabricLook {
  face: string
  back: string
  firstInk: string
  secondInk: string
  hem: string
  sheen: string
  sheenStrength: number
  sheenRoughness: number
  roughness: number
  anisotropy: number
  specular: number
  refraction: number
  grazing: string
  grazingStrength: number
  weaveScale: number
  weaveDepth: number
  glow: number
}

export const FABRIC_CHOICES = [
  { value: 'silk', label: 'Silk' },
  { value: 'linen', label: 'Linen' },
  { value: 'velvet', label: 'Velvet' },
] as const

export const FABRIC_PHYSICS: Record<FabricName, FabricPhysics> = {
  silk: {
    gravity: 7,
    shearCompliance: 4e-6,
    bendCompliance: 9e-6,
    broadBendCompliance: 4e-4,
    airGrip: 3.4,
    drag: 0.25,
    formFriction: 0.45,
    floorFriction: 0.6,
  },
  linen: {
    gravity: 8.5,
    shearCompliance: 1e-6,
    bendCompliance: 3e-6,
    broadBendCompliance: 1.2e-5,
    airGrip: 2.2,
    drag: 0.5,
    formFriction: 0.55,
    floorFriction: 0.8,
  },
  velvet: {
    gravity: 11,
    shearCompliance: 1.5e-6,
    bendCompliance: 6e-6,
    broadBendCompliance: 3e-5,
    airGrip: 1.1,
    drag: 0.7,
    formFriction: 0.6,
    floorFriction: 0.9,
  },
}

export const FABRIC_LOOKS: Record<FabricName, FabricLook> = {
  silk: {
    face: '#86dcc0',
    back: '#cdeedd',
    firstInk: '#f3ecd6',
    secondInk: '#23766c',
    hem: '#f3ecd6',
    sheen: '#e4fff2',
    sheenStrength: 0.16,
    sheenRoughness: 0.35,
    roughness: 0.3,
    anisotropy: 0.72,
    specular: 1,
    refraction: 1.95,
    grazing: '#17877c',
    grazingStrength: 0.8,
    weaveScale: 170,
    weaveDepth: 0.05,
    glow: 0.24,
  },
  linen: {
    face: '#d9c8a8',
    back: '#cbb894',
    firstInk: '#a4432f',
    secondInk: '#f1e7d2',
    hem: '#e6d8bb',
    sheen: '#fff3dc',
    sheenStrength: 0.25,
    sheenRoughness: 0.8,
    roughness: 0.92,
    anisotropy: 0,
    specular: 0.35,
    refraction: 1.5,
    grazing: '#d9c8a8',
    grazingStrength: 0,
    weaveScale: 72,
    weaveDepth: 0.42,
    glow: 0.16,
  },
  velvet: {
    face: '#0d2a66',
    back: '#1d2c55',
    firstInk: '#071842',
    secondInk: '#d9a24a',
    hem: '#d9a24a',
    sheen: '#8fb6ff',
    sheenStrength: 1.15,
    sheenRoughness: 0.3,
    roughness: 0.95,
    anisotropy: 0,
    specular: 0.15,
    refraction: 1.5,
    grazing: '#4f86ee',
    grazingStrength: 0.75,
    weaveScale: 110,
    weaveDepth: 0.12,
    glow: 0,
  },
}
