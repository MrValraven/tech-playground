import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Vector3 } from 'three'
import type { WebGLProgramParametersWithUniforms } from 'three'
import { ambience } from './ambience'
import type { LaundryLine } from './district'
import { weaveFlag } from './flags'
import { catchLanternLight } from './lanternLight'
import { createRandom, pickFrom, randomBetween } from './random'
import type { RandomSource } from './random'

const COLUMNS = 7
const ROWS = 8
const CLOTH_COLORS = ['#f7f3ea', '#fbf8f0', '#e9eef2', '#c6402f', '#2f5e93', '#e8b23a', '#7fae9b', '#e59a8f', '#4a4f63', '#f2d9c4'] as const

interface Patch {
  pointAt: (across: number, down: number) => [number, number]
  colors: readonly string[]
  stripes?: number
}

interface Garment {
  width: number
  patches: Patch[]
}

const rectangle =
  (left: number, right: number, bottom: number, top = 0) =>
  (across: number, down: number): [number, number] => [left + (right - left) * across, top + (bottom - top) * down]

function createGarment(random: RandomSource, drop: number): Garment {
  const color = pickFrom(random, CLOTH_COLORS)
  const accent = pickFrom(random, CLOTH_COLORS)
  const kind = random()
  if (kind < 0.3) {
    const length = Math.min(0.72, drop * 0.8)
    const sleeve =
      (side: number) =>
      (across: number, down: number): [number, number] => {
        const shoulder = 0.21 + across * 0.2
        return [side * (shoulder + down * 0.04), -across * 0.1 - down * 0.3]
      }
    const stripes = random() > 0.55 ? 8 : undefined
    return {
      width: 0.88,
      patches: [
        { pointAt: (across, down) => [(across - 0.5) * (0.46 + down * 0.05), -down * length], colors: [color, accent], stripes },
        { pointAt: sleeve(1), colors: [color] },
        { pointAt: sleeve(-1), colors: [color] },
      ],
    }
  }
  if (kind < 0.48) {
    const length = Math.min(0.94, drop)
    const leg =
      (side: number) =>
      (across: number, down: number): [number, number] => [
        side * (0.005 + across * 0.2 + down * 0.03),
        -down * length,
      ]
    const trouserColor = pickFrom(random, ['#35507a', '#2d3448', '#8a7a62', '#3f4a3c'])
    return {
      width: 0.48,
      patches: [
        { pointAt: leg(1), colors: [trouserColor] },
        { pointAt: leg(-1), colors: [trouserColor] },
      ],
    }
  }
  if (kind < 0.68) {
    const width = randomBetween(random, 0.95, 1.35)
    return { width: width + 0.08, patches: [{ pointAt: rectangle(-width / 2, width / 2, -drop * 0.96), colors: [pickFrom(random, ['#fbf8f0', '#f7f3ea', '#dfe9f1', '#f4dfd8']), accent], stripes: random() > 0.7 ? 5 : undefined }] }
  }
  if (kind < 0.86) {
    const width = randomBetween(random, 0.42, 0.6)
    return { width: width + 0.07, patches: [{ pointAt: rectangle(-width / 2, width / 2, -drop * 0.62), colors: [color, accent], stripes: 6 }] }
  }
  return {
    width: 0.42,
    patches: [-0.1, 0.1].map(center => ({
      pointAt: (across: number, down: number): [number, number] => [
        center + (across - 0.5) * 0.1 + Math.max(0, down - 0.6) * 0.16,
        -down * 0.32,
      ],
      colors: [color],
    })),
  }
}

export function createLaundryGeometry(lines: LaundryLine[], flags: Vector3[]) {
  const random = createRandom(28)
  const positions: number[] = []
  const facings: number[] = []
  const colors: number[] = []
  const sways: number[] = []
  const paint = new Color()
  const along = new Vector3()
  const facing = new Vector3()
  const spot = new Vector3()

  for (const { start, end, drop } of lines) {
    const length = start.distanceTo(end)
    along.copy(end).sub(start).normalize()
    facing.set(-along.z, 0, along.x).normalize()
    if (facing.z < 0) facing.negate()
    let cursor = randomBetween(random, 0.1, 0.3)
    while (cursor < length - 0.4) {
      const garment = createGarment(random, drop)
      if (cursor + garment.width > length - 0.05) break
      const middle = cursor + garment.width / 2
      cursor += garment.width + randomBetween(random, 0.02, 0.16)
      const phase = random() * Math.PI * 2
      for (const { pointAt, colors: patchColors, stripes } of garment.patches) {
        const vertexAt = (column: number, row: number) => {
          const [offsetAlong, offsetDown] = pointAt(column / COLUMNS, row / ROWS)
          const share = (middle + offsetAlong) / length
          const sag = Math.sin(share * Math.PI) * -0.09
          spot.copy(start).addScaledVector(along, middle + offsetAlong)
          const fold = Math.sin(offsetAlong * 17 + phase) * 0.022 * Math.min(1, -offsetDown * 4)
          spot.addScaledVector(facing, fold)
          positions.push(spot.x, spot.y + sag + offsetDown, spot.z)
          facings.push(facing.x, facing.y, facing.z)
          sways.push(-offsetDown, phase)
          const isStripe = stripes !== undefined && Math.floor((row / ROWS) * stripes) % 2 === 1
          paint.set(isStripe ? patchColors[1] : patchColors[0])
          colors.push(paint.r, paint.g, paint.b)
        }
        for (let row = 0; row < ROWS; row++) {
          for (let column = 0; column < COLUMNS; column++) {
            vertexAt(column, row)
            vertexAt(column, row + 1)
            vertexAt(column + 1, row)
            vertexAt(column + 1, row)
            vertexAt(column, row + 1)
            vertexAt(column + 1, row + 1)
          }
        }
      }
    }
  }
  flags.forEach(corner => weaveFlag({ positions, facings, colors, sways }, corner))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(facings), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geometry.setAttribute('sway', new BufferAttribute(new Float32Array(sways), 2))
  return geometry
}

const SWAY_DECLARATIONS = `
attribute vec2 sway;
uniform float gustPhase;
uniform float breeze;
float swayReach(vec3 spot, vec2 hang) {
  float travel = spot.x * 1.9 + spot.z * 1.3;
  float swell = sin(gustPhase * 1.6 - travel * 0.45) * 0.5 + 0.5;
  float flutter = sin(gustPhase * 4.2 - travel * 2.6 + hang.y * 0.35 + hang.x * 3.4);
  float lift = breeze * (0.16 + swell * 0.62);
  return hang.x * (lift + hang.x * lift * 0.35) + flutter * breeze * hang.x * 0.15;
}`

const SWAY_POSITION = `
#include <begin_vertex>
float reachOut = swayReach(position, sway);
transformed += normalize(normal) * reachOut;
transformed.y += min(sway.x, reachOut * reachOut * 0.42);
transformed.x += breeze * sway.x * 0.1 * sin(gustPhase * 1.6 - position.x * 0.8);`

const SWAY_NORMAL = `
#include <beginnormal_vertex>
vec3 lineDirection = normalize(cross(vec3(0.0, 1.0, 0.0), normal));
float reachHere = swayReach(position, sway);
float reachBeside = swayReach(position + lineDirection * 0.05, sway);
float reachBelow = swayReach(position, sway + vec2(0.05, 0.0));
float fold = cos(dot(position, lineDirection) * 17.0 + sway.y) * 0.3 * min(1.0, sway.x * 4.0);
objectNormal = normalize(normal - lineDirection * ((reachBeside - reachHere) / 0.05 + fold) + vec3(0.0, (reachBelow - reachHere) / 0.05, 0.0));`

function addSway(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.gustPhase = ambience.gustPhase
  shader.uniforms.breeze = ambience.breeze
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>${SWAY_DECLARATIONS}`)
    .replace('#include <beginnormal_vertex>', SWAY_NORMAL)
    .replace('#include <begin_vertex>', SWAY_POSITION)
}

export const clothMaterial = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.9 })
clothMaterial.onBeforeCompile = addSway
catchLanternLight(clothMaterial)

export const clothShadowMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
clothShadowMaterial.onBeforeCompile = addSway
