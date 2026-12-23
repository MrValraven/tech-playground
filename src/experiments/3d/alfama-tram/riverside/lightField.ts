import {
  AddEquation,
  Color,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  PlaneGeometry,
  ShaderMaterial,
  SrcAlphaFactor,
  ZeroFactor,
} from 'three'
import type { ColorRepresentation } from 'three'
import { ambience } from '../ambience'
import { lampGlow } from './paintKit'

const HALO = 0
const POOL = 1

const vertexShader = `
  attribute vec4 place;
  attribute vec4 tint;
  attribute vec4 pose;
  varying vec2 spot;
  varying vec4 light;
  varying float isPool;
  void main() {
    spot = uv * 2.0 - 1.0;
    light = tint;
    isPool = pose.x;
    vec4 center;
    if (pose.x > 0.5) {
      vec2 flat2 = vec2(position.x * pose.y, position.y) * place.w;
      vec2 turned = vec2(flat2.x * pose.z - flat2.y * pose.w, flat2.x * pose.w + flat2.y * pose.z);
      center = viewMatrix * vec4(place.x + turned.x, place.y, place.z + turned.y, 1.0);
    } else {
      center = viewMatrix * vec4(place.xyz, 1.0);
      center.xy += position.xy * place.w;
      center.z += 0.3;
    }
    if (tint.a <= 0.001) center = vec4(0.0, 0.0, 10.0, 1.0);
    gl_Position = projectionMatrix * center;
  }`

const fragmentShader = `
  uniform float lampShare;
  uniform float wetness;
  varying vec2 spot;
  varying vec4 light;
  varying float isPool;
  void main() {
    float reach = clamp(1.0 - length(spot), 0.0, 1.0);
    float halo = pow(reach, 3.0) * (0.42 + wetness * 0.2) + pow(reach, 12.0) * 0.9;
    float pool = reach * reach * (0.5 + wetness * 0.15);
    gl_FragColor = vec4(light.rgb, mix(halo, pool, isPool) * light.a * lampShare);
    #include <colorspace_fragment>
  }`

interface LightOptions {
  color: ColorRepresentation
  size: number
  isPool?: boolean
  stretch?: number
}

export function createLightField(capacity: number) {
  const plane = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.attributes.position)
  geometry.setAttribute('uv', plane.attributes.uv)
  const places = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage)
  const tints = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage)
  const poses = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage)
  geometry.setAttribute('place', places)
  geometry.setAttribute('tint', tints)
  geometry.setAttribute('pose', poses)
  geometry.instanceCount = 0
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { lampShare: lampGlow, wetness: ambience.wetness },
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: SrcAlphaFactor,
    blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  const paint = new Color()

  return {
    mesh,
    add({ color, size, isPool = false, stretch = 1 }: LightOptions) {
      const index = geometry.instanceCount
      if (index >= capacity) throw new Error(`Alfama riverside: the light field holds ${capacity} lights and one more was asked for.`)
      geometry.instanceCount = index + 1
      paint.set(color)
      places.setXYZW(index, 0, 0, 0, size)
      tints.setXYZW(index, paint.r, paint.g, paint.b, 0)
      poses.setXYZW(index, isPool ? POOL : HALO, stretch, 1, 0)
      return index
    },
    set(index: number, x: number, y: number, z: number, strength: number, turn = 0) {
      places.setXYZ(index, x, y, z)
      tints.setW(index, strength)
      poses.setZ(index, Math.cos(turn))
      poses.setW(index, -Math.sin(turn))
    },
    update() {
      mesh.visible = lampGlow.value > 0.01
      places.needsUpdate = true
      tints.needsUpdate = true
      poses.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      plane.dispose()
    },
  }
}

export type LightField = ReturnType<typeof createLightField>
