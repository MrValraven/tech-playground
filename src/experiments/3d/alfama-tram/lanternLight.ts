import { ClampToEdgeWrapping, Color, Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector3 } from 'three'
import type { Material, WebGLProgramParametersWithUniforms } from 'three'

const CELL = 0.8
const REGION = { from: new Vector3(-44.4, -9.2, -40), to: new Vector3(44.4, 29.2, 32) }
const REACH = 9
const NEAREST = 1.1

export interface LanternGlowSource {
  position: Vector3
  strength: number
}

const emptyVolume = new Data3DTexture(new Uint8Array(4), 1, 1, 1)
emptyVolume.needsUpdate = true

export const lanternLight = {
  volume: { value: emptyVolume },
  share: { value: 0 },
}

const regionFrom = { value: REGION.from }
const regionSize = { value: REGION.to.clone().sub(REGION.from) }
const lampColor = { value: new Color('#ffae57') }

export function bakeLanternLight(sources: LanternGlowSource[]) {
  const size = REGION.to.clone().sub(REGION.from)
  const [columns, rows, layers] = size.toArray().map(length => Math.round(length / CELL))
  const light = new Float32Array(columns * rows * layers * 4)
  const reachInCells = Math.ceil(REACH / CELL)
  for (const { position, strength } of sources) {
    const centerX = (position.x - REGION.from.x) / CELL
    const centerY = (position.y - REGION.from.y) / CELL
    const centerZ = (position.z - REGION.from.z) / CELL
    for (let layer = Math.max(0, Math.floor(centerZ) - reachInCells); layer < Math.min(layers, centerZ + reachInCells); layer++) {
      for (let row = Math.max(0, Math.floor(centerY) - reachInCells); row < Math.min(rows, centerY + reachInCells); row++) {
        for (let column = Math.max(0, Math.floor(centerX) - reachInCells); column < Math.min(columns, centerX + reachInCells); column++) {
          const towardX = (centerX - column - 0.5) * CELL
          const towardY = (centerY - row - 0.5) * CELL
          const towardZ = (centerZ - layer - 0.5) * CELL
          const distance = Math.hypot(towardX, towardY, towardZ)
          if (distance > REACH) continue
          const window = 1 - (distance / REACH) ** 4
          const irradiance = (strength * window * window) / Math.max(distance, NEAREST) ** 1.9
          const offset = ((layer * rows + row) * columns + column) * 4
          light[offset] += (towardX / distance) * irradiance
          light[offset + 1] += (towardY / distance) * irradiance
          light[offset + 2] += (towardZ / distance) * irradiance
          light[offset + 3] += irradiance
        }
      }
    }
  }
  const packed = new Uint16Array(light.length)
  for (let index = 0; index < light.length; index++) {
    if (light[index] !== 0) packed[index] = DataUtils.toHalfFloat(light[index])
  }
  const volume = new Data3DTexture(packed, columns, rows, layers)
  volume.format = RGBAFormat
  volume.type = HalfFloatType
  volume.minFilter = LinearFilter
  volume.magFilter = LinearFilter
  volume.wrapS = volume.wrapT = volume.wrapR = ClampToEdgeWrapping
  volume.needsUpdate = true
  return volume
}

function addLanternLight(shader: WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, {
    lanternVolume: lanternLight.volume,
    lanternShare: lanternLight.share,
    lanternFrom: regionFrom,
    lanternSize: regionSize,
    lanternColor: lampColor,
  })
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 lanternSpot;')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 lanternPlace = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        lanternPlace = batchingMatrix * lanternPlace;
      #endif
      #ifdef USE_INSTANCING
        lanternPlace = instanceMatrix * lanternPlace;
      #endif
      lanternSpot = (modelMatrix * lanternPlace).xyz;`
    )
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 lanternSpot;
      uniform highp sampler3D lanternVolume;
      uniform float lanternShare;
      uniform vec3 lanternFrom;
      uniform vec3 lanternSize;
      uniform vec3 lanternColor;`
    )
    .replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      if (lanternShare > 0.0) {
        vec3 lanternNormal = inverseTransformDirection(normal, viewMatrix);
        vec4 lantern = texture(lanternVolume, (lanternSpot + lanternNormal * 0.35 - lanternFrom) / lanternSize);
        float caught = max(dot(lanternNormal, lantern.xyz), 0.0) + lantern.a * 0.12;
        reflectedLight.directDiffuse += lanternColor * caught * lanternShare * BRDF_Lambert(material.diffuseColor);
      }`
    )
}

export function catchLanternLight(material: Material) {
  const prepare = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    prepare.call(material, shader, renderer)
    addLanternLight(shader)
  }
  const ownKey = `lantern ${prepare.toString()}`
  material.customProgramCacheKey = () => ownKey
}
