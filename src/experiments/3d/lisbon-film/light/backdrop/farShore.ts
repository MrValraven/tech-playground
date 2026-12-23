import { BufferAttribute, BufferGeometry, MathUtils, Mesh, MeshStandardMaterial } from 'three'
import { RIVER_LEVEL } from '../../../alfama-tram/terrain'
import { settleInTown } from './townMaterial'
import type { TownPaint, TownSettings } from './townMaterial'

const AROUND = 420
const rings = [
  { radius: 0, rise: 0 },
  { radius: 3, rise: 0.08 },
  { radius: 26, rise: 0.34 },
  { radius: 62, rise: 0.72 },
  { radius: 92, rise: 0.6 },
  { radius: 150, rise: 0.5 },
  { radius: 215, rise: 1.12 },
  { radius: 260, rise: 0.95 },
  { radius: 380, rise: 1 },
  { radius: 490, rise: 1.75 },
  { radius: 560, rise: 1.4 },
]

const ridge = (angle: number, seed: number) =>
  Math.sin(angle * 5 + seed) * 0.34 + Math.sin(angle * 11 + seed * 2.3) * 0.22 + Math.sin(angle * 23 + seed * 1.7) * 0.11 + Math.sin(angle * 61 + seed * 3.1) * 0.045

const nearness = (angle: number, center: number, width: number) => {
  const gap = Math.atan2(Math.sin(angle - center), Math.cos(angle - center))
  return Math.exp(-((gap / width) ** 2))
}

const SOUTH = Math.PI / 2
const DOWNSTREAM = Math.PI
const UPSTREAM = 0

function createShoreGeometry() {
  const positions: number[] = []
  const inlands: number[] = []
  const index: number[] = []
  for (let step = 0; step <= AROUND; step++) {
    const angle = (step / AROUND) * Math.PI * 2
    const south = nearness(angle, SOUTH, 0.95)
    const mouth = nearness(angle, DOWNSTREAM - 0.24, 0.26)
    const lagoon = nearness(angle, UPSTREAM + 0.26, 0.34)
    const start = 930 - 190 * south + ridge(angle, 4.2) * 55 - 9 * Math.sin(angle * 31)
    const tall = MathUtils.lerp(46, 36, south) * (1 - 0.74 * mouth) * (1 - 0.6 * lagoon)
    rings.forEach(({ radius, rise }, ring) => {
      const reach = start + radius
      const height = rise * tall * (1 + ridge(angle, 1.3 + ring * 2.1) * (ring < 2 ? 0.2 : 0.62))
      positions.push(Math.cos(angle) * reach, RIVER_LEVEL - 0.6 + Math.max(0, height) + (ring === 1 ? 1.4 : 0), Math.sin(angle) * reach)
      inlands.push(radius)
    })
  }
  for (let step = 0; step < AROUND; step++) {
    for (let ring = 0; ring < rings.length - 1; ring++) {
      const corner = step * rings.length + ring
      const next = corner + rings.length
      index.push(corner, next, corner + 1, corner + 1, next, next + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('inland', new BufferAttribute(new Float32Array(inlands), 1))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

const shorePaint: TownPaint = {
  vertexDeclarations: 'attribute float inland;\nvarying float inlandReach;',
  placeVertex: 'inlandReach = inland;',
  fragmentDeclarations: 'varying float inlandReach;',
  paintSurface: `
    vec3 paintedGlow = vec3(0.0);
    float paintedRoughness = 0.95;
    float bearing = atan(townSpot.z, townSpot.x) * 1000.0;
    vec2 plot = vec2(bearing, townSpot.y * 1.6);
    float woods = townNoise(plot * vec2(0.035, 0.1)) * 0.6 + townNoise(plot * vec2(0.13, 0.34)) * 0.4;
    vec3 land = mix(vec3(0.055, 0.075, 0.04), vec3(0.25, 0.22, 0.12), smoothstep(0.38, 0.74, woods));
    float settled = smoothstep(0.34, 0.78, townNoise(vec2(bearing * 0.017, 4.0)) * 0.7 + townNoise(vec2(bearing * 0.09, 9.0)) * 0.3) * smoothstep(150.0, 10.0, inlandReach);
    float street = floor(bearing / 7.3);
    float stagger = townHash(vec2(street, 2.0));
    vec2 plotGrid = vec2(bearing / 7.3, townSpot.y / (2.3 + stagger * 1.3) + stagger * 5.0);
    vec2 house = floor(plotGrid);
    vec2 within = fract(plotGrid);
    float isHouse = step(0.6, townHash(house)) * smoothstep(0.05, 0.2, within.x) * smoothstep(0.55 + stagger * 0.4, 0.4 + stagger * 0.4, within.x) * settled;
    vec3 front = mix(vec3(0.82, 0.77, 0.68), vec3(0.5, 0.24, 0.14), smoothstep(0.6, 0.72, within.y));
    diffuseColor.rgb = mix(land, front, isHouse * 0.62);
    vec2 lampGrid = vec2(bearing / 4.6, townSpot.y / 1.9);
    vec2 lampCell = floor(lampGrid);
    float lampSeed = townHash(lampCell + 40.0);
    vec2 stray = vec2(fract(lampSeed * 113.0), fract(lampSeed * 57.0)) * 0.7 + 0.15;
    vec2 lampSpot = (fract(lampGrid) - stray) * vec2(4.6, 1.9);
    float isLamp = step(mix(0.95, 0.8, settled), lampSeed) * smoothstep(170.0, 10.0, inlandReach) * exp(-dot(lampSpot, lampSpot) * 5.0);
    paintedGlow += mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.82, 0.6), fract(lampSeed * 31.0)) * isLamp * townLampShare * 11.0 * (0.4 + fract(lampSeed * 71.0));`,
}

export function createFarShore(settings: TownSettings) {
  const geometry = createShoreGeometry()
  const material = settleInTown(new MeshStandardMaterial(), settings, shorePaint)
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  return {
    mesh,
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
