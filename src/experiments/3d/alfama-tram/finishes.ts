import { Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial } from 'three'
import type { MeshStandardMaterialParameters, Texture } from 'three'
import { catchLanternLight } from './lanternLight'
import { textures } from './paintedTextures'

const painted = (parameters: MeshStandardMaterialParameters) =>
  new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, ...parameters })

const tiled = (map: Texture) =>
  painted({ map, bumpMap: textures.glazeRelief, bumpScale: 0.6, roughness: 0.32, envMapIntensity: 1.1 })

const litWindow = () =>
  new MeshStandardMaterial({
    map: textures.windowByDay,
    roughness: 0.12,
    metalness: 0.25,
    emissive: '#ffffff',
    emissiveMap: textures.windowInterior,
    emissiveIntensity: 0,
    envMapIntensity: 2.6,
  })

export const finishes = {
  plaster: painted({ map: textures.plaster, bumpMap: textures.grain, bumpScale: 0.5, roughness: 0.92 }),
  cobaltRosette: tiled(textures.cobaltRosette),
  greenLozenge: tiled(textures.greenLozenge),
  diamondPoint: tiled(textures.diamondPoint),
  linkedRings: tiled(textures.linkedRings),
  crimsonLeaf: tiled(textures.crimsonLeaf),
  honeyStar: tiled(textures.honeyStar),
  seaWave: tiled(textures.seaWave),
  inkGarland: tiled(textures.inkGarland),
  tilePanel: painted({ map: textures.riverPanel, roughness: 0.3 }),
  stone: painted({ map: textures.stone, bumpMap: textures.grain, bumpScale: 0.6, roughness: 0.78 }),
  roofBed: painted({ color: '#7a3d28', roughness: 0.95 }),
  roofTile: painted({ vertexColors: false, bumpMap: textures.grain, bumpScale: 0.8, roughness: 0.82 }),
  iron: painted({ color: '#20262a', roughness: 0.5, metalness: 0.55 }),
  ironPiece: painted({ vertexColors: false, color: '#20262a', roughness: 0.5, metalness: 0.55 }),
  stonePiece: painted({ vertexColors: false, map: textures.stone, roughness: 0.78 }),
  wood: painted({ roughness: 0.55 }),
  woodPiece: painted({ vertexColors: false, roughness: 0.5 }),
  terracotta: painted({ vertexColors: false, color: '#b9633c', roughness: 0.85 }),
  glassEarly: litWindow(),
  glassEvening: litWindow(),
  glassLate: litWindow(),
  glassDark: litWindow(),
  mortar: painted({ color: '#5f594f', roughness: 0.95 }),
  cobble: painted({ vertexColors: false, roughness: 0.72 }),
  waves: painted({ map: textures.waves, bumpMap: textures.wavesRelief, bumpScale: 1.4, roughness: 0.6 }),
  border: painted({ map: textures.border, bumpMap: textures.borderRelief, bumpScale: 1.4, roughness: 0.6 }),
  cobbleGround: painted({ map: textures.cobbles, bumpMap: textures.cobblesRelief, bumpScale: 1.6, roughness: 0.74 }),
  hillside: painted({ map: textures.meadow, bumpMap: textures.grain, bumpScale: 1.4, roughness: 0.96 }),
  ashlar: painted({ map: textures.ashlar, bumpMap: textures.ashlarRelief, bumpScale: 1.5, roughness: 0.9 }),
  roofFloor: painted({ map: textures.stone, color: '#c98a66', roughness: 0.85 }),
  strata: painted({ map: textures.strata, bumpMap: textures.strata, bumpScale: 1.2, roughness: 0.95 }),
  plinthBase: painted({ color: '#2b2321', roughness: 0.42 }),
  steel: painted({ color: '#b9b7b0', roughness: 0.24, metalness: 0.95 }),
  brass: painted({ color: '#d9a441', roughness: 0.28, metalness: 1 }),
  water: painted({ color: '#4f7f86', roughness: 0.06, metalness: 0.1, envMapIntensity: 2 }),
  copper: painted({ color: '#7fae9b', roughness: 0.62, metalness: 0.25 }),
  lampGlass: painted({ vertexColors: false, color: '#fff3dc', emissive: '#ffb45a', emissiveIntensity: 0, roughness: 0.2 }),
  leaf: painted({ vertexColors: false, side: DoubleSide, roughness: 0.62 }),
  bark: painted({ color: '#8a7a66', roughness: 0.95 }),
  tramYellow: new MeshPhysicalMaterial({
    color: '#ffbe12',
    vertexColors: true,
    roughness: 0.36,
    clearcoat: 0.8,
    clearcoatRoughness: 0.16,
  }),
  tramWhite: new MeshPhysicalMaterial({
    color: '#f4eedd',
    vertexColors: true,
    roughness: 0.4,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
  }),
  tramRoof: painted({ color: '#d8d5c8', roughness: 0.6 }),
  tramWood: painted({ color: '#8a4b22', roughness: 0.35 }),
  tramIron: painted({ color: '#2a2622', roughness: 0.6, metalness: 0.4 }),
  tramGlass: new MeshStandardMaterial({
    color: '#cfe0e0',
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    envMapIntensity: 2.4,
  }),
  tramCeilingLamp: painted({ color: '#fff4dd', emissive: '#ffcf8a', emissiveIntensity: 0 }),
}

export type FinishName = keyof typeof finishes

Object.values(finishes).forEach(catchLanternLight)

const wetSurfaces = (
  [
    ['cobble', 0.16, 0.5],
    ['mortar', 0.1, 0.42],
    ['cobbleGround', 0.14, 0.52],
    ['hillside', 0.7, 0.72],
    ['ashlar', 0.5, 0.76],
    ['roofFloor', 0.3, 0.68],
    ['waves', 0.14, 0.62],
    ['border', 0.14, 0.62],
    ['stone', 0.4, 0.82],
    ['stonePiece', 0.4, 0.82],
    ['roofTile', 0.3, 0.68],
    ['roofBed', 0.4, 0.7],
    ['plaster', 0.72, 0.9],
  ] as [FinishName, number, number][]
).map(([name, wetRoughness, darkening]) => ({
  material: finishes[name],
  dryRoughness: finishes[name].roughness,
  wetRoughness,
  darkening,
  dryColor: finishes[name].color.clone(),
}))

export function soakSurfaces(wetness: number) {
  for (const { material, dryRoughness, wetRoughness, darkening, dryColor } of wetSurfaces) {
    material.roughness = dryRoughness + (wetRoughness - dryRoughness) * wetness
    material.color.copy(dryColor).multiplyScalar(1 + (darkening - 1) * wetness)
  }
}

const NIGHT_WINDOW = new Color('#ffd9a0')
const windowGroups = [
  { material: finishes.glassEarly, startsAt: 0.12 },
  { material: finishes.glassEvening, startsAt: 0.42 },
  { material: finishes.glassLate, startsAt: 0.7 },
]

const rampFrom = (value: number, start: number, length: number) => Math.min(Math.max((value - start) / length, 0), 1)

export function lightWindows(nightShare: number) {
  for (const { material, startsAt } of windowGroups) {
    material.emissive.copy(NIGHT_WINDOW)
    material.emissiveIntensity = rampFrom(nightShare, startsAt, 0.22) * 1.5
  }
  const lampShare = rampFrom(nightShare, 0.2, 0.3)
  finishes.lampGlass.emissiveIntensity = lampShare * 4.5
  finishes.tramCeilingLamp.emissiveIntensity = 0.35 + lampShare * 2.8
  return lampShare
}
