import { BufferAttribute, Color, MeshStandardMaterial, Vector3 } from 'three'
import type { BufferGeometry, ColorRepresentation, Matrix4 } from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { ambience } from '../ambience'
import { catchLanternLight } from '../lanternLight'

const KEPT_ATTRIBUTES = new Set(['position', 'normal'])
const PLAIN_ROLE = 0
const LIVERY_ROLE = 1
const BRAKE_ROLE = 2
const LIT_WINDOW_ROLE = 3

export interface PaintOptions {
  color?: ColorRepresentation
  colorOfTriangle?: (triangle: number) => ColorRepresentation
  roughness?: number
  metalness?: number
  glow?: number
  frame?: Matrix4
  isLivery?: boolean | ((triangle: number) => boolean)
  isBrakeLight?: boolean
  isLitWindow?: boolean
  swayAt?: (x: number, y: number) => number
}

export interface PaintedModel {
  detailed: BufferGeometry
  shadowCaster: BufferGeometry
}

function flattened(geometry: BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry
  Object.keys(flat.attributes)
    .filter(name => !KEPT_ATTRIBUTES.has(name))
    .forEach(name => flat.deleteAttribute(name))
  flat.clearGroups()
  if (!flat.attributes.normal) flat.computeVertexNormals()
  return flat
}

export function softened(geometry: BufferGeometry, creaseAngle = 0.75) {
  return toCreasedNormals(geometry, creaseAngle)
}

const SMALLEST_SHADOW_AREA = 0.42
const SMALLEST_SHADOW_SHARE = 0.09
const extent = new Vector3()

function broadestFace(geometry: BufferGeometry) {
  geometry.computeBoundingBox()
  geometry.boundingBox?.getSize(extent)
  const [, middle, longest] = extent.toArray().sort((one, other) => one - other)
  return middle * longest
}

function createShadowCaster(model: BufferGeometry, parts: BufferGeometry[]) {
  const smallest = Math.min(SMALLEST_SHADOW_AREA, broadestFace(model) * SMALLEST_SHADOW_SHARE)
  return mergeGeometries(parts.filter(part => broadestFace(part) >= smallest)) ?? model.clone()
}

export function createPaintCollector() {
  const parts: BufferGeometry[] = []
  const paint = new Color()

  function merge() {
    const merged = mergeGeometries(parts)
    if (!merged) throw new Error('Alfama riverside: some painted parts could not be joined because their vertex layouts differ.')
    return merged
  }

  return {
    add(geometry: BufferGeometry, options: PaintOptions = {}) {
      const { color = '#ffffff', colorOfTriangle, roughness = 0.55, metalness = 0, glow = 0, frame, swayAt } = options
      const part = flattened(geometry)
      const { position } = part.attributes
      const colors = new Float32Array(position.count * 3)
      const surfaces = new Float32Array(position.count * 4)
      const sways = new Float32Array(position.count)
      const { isLivery, isBrakeLight, isLitWindow } = options
      const roleOf = (triangle: number) => {
        if (isBrakeLight) return BRAKE_ROLE
        if (isLitWindow) return LIT_WINDOW_ROLE
        return (typeof isLivery === 'function' ? isLivery(triangle) : isLivery) ? LIVERY_ROLE : PLAIN_ROLE
      }
      paint.set(color)
      for (let vertex = 0; vertex < position.count; vertex++) {
        if (colorOfTriangle && vertex % 3 === 0) paint.set(colorOfTriangle(vertex / 3))
        paint.toArray(colors, vertex * 3)
        surfaces.set([roughness, metalness, glow, roleOf(Math.floor(vertex / 3))], vertex * 4)
        if (swayAt) sways[vertex] = swayAt(position.getX(vertex), position.getY(vertex))
      }
      part.setAttribute('color', new BufferAttribute(colors, 3))
      part.setAttribute('surface', new BufferAttribute(surfaces, 4))
      part.setAttribute('sway', new BufferAttribute(sways, 1))
      if (frame) part.applyMatrix4(frame)
      parts.push(part)
    },
    merge,
    build(): PaintedModel {
      const detailed = merge()
      return { detailed, shadowCaster: createShadowCaster(detailed, parts) }
    },
  }
}

export type PaintCollector = ReturnType<typeof createPaintCollector>

export const lampGlow = { value: 0 }

export function createPaintMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })
  material.onBeforeCompile = shader => {
    shader.uniforms.elapsed = ambience.elapsed
    shader.uniforms.breeze = ambience.breeze
    shader.uniforms.wetness = ambience.wetness
    shader.uniforms.lampGlow = lampGlow
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 surface;
        attribute float sway;
        uniform float elapsed;
        uniform float breeze;
        varying vec4 paintSurface;
        varying float braking;`
      )
      .replace(
        '#include <color_vertex>',
        `vColor = vec4(color, 1.0);
        paintSurface = surface;
        braking = 0.0;
        #ifdef USE_BATCHING_COLOR
          vec4 livery = getBatchingColor(getIndirectIndex(gl_DrawID));
          if (surface.w > 0.5 && surface.w < 1.5) vColor.rgb *= livery.rgb;
          if (surface.w > 1.5 && surface.w < 2.5) braking = livery.a;
        #endif`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (sway > 0.0) {
          float gust = elapsed * (2.2 + breeze * 3.4);
          #ifdef USE_BATCHING
            gust += batchingMatrix[3].z;
          #endif
          float flutter = sin(position.x * 5.2 + position.y * 1.7 + gust * 2.1) + 0.5 * sin(position.x * 9.1 - position.y * 2.6 + gust * 3.3);
          transformed.z += flutter * sway * (0.25 + breeze) * 0.55;
          transformed.y += sin(gust + position.x * 3.0) * sway * 0.18;
        }`
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float wetness;
        uniform float lampGlow;
        varying vec4 paintSurface;
        varying float braking;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = mix(paintSurface.x, paintSurface.x * 0.5, wetness);'
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = paintSurface.y;')
      .replace(
        '#include <emissivemap_fragment>',
        `vec3 lampColor = paintSurface.w > 2.5 ? vec3(1.0, 0.6, 0.26) : diffuseColor.rgb;
        totalEmissiveRadiance += lampColor * paintSurface.z * lampGlow + diffuseColor.rgb * braking * 3.2;`
      )
  }
  catchLanternLight(material)
  return material
}
