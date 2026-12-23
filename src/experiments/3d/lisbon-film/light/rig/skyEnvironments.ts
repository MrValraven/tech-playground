import { BackSide, Color, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three'
import type { SkyState } from '../../../alfama-tram/daylight'

const vertexShader = `
  varying vec3 heading;
  void main() {
    heading = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`

const fragmentShader = `
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 ground;
  uniform vec3 sunColor;
  uniform vec3 sunDirection;
  uniform float sunGlow;
  varying vec3 heading;
  void main() {
    vec3 direction = normalize(heading);
    vec3 color = mix(horizon, zenith, pow(clamp(direction.y, 0.0, 1.0), 0.55));
    color = mix(color, ground, smoothstep(0.02, -0.12, direction.y));
    float sunward = max(dot(direction, sunDirection), 0.0);
    color += sunColor * (pow(sunward, 8.0) * 0.6 + pow(sunward, 90.0) * 5.0) * sunGlow;
    gl_FragColor = vec4(color, 1.0);
  }`

const keyOf = (hour: number, { sunDirection, sunStrength }: SkyState) =>
  [hour.toFixed(1), ...sunDirection.toArray().map(part => part.toFixed(1)), Math.min(1, sunStrength / 3).toFixed(1)].join(' ')

export function createSkyEnvironments() {
  const scene = new Scene()
  const geometry = new SphereGeometry(20, 32, 20)
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new Color() },
      horizon: { value: new Color() },
      ground: { value: new Color() },
      sunColor: { value: new Color() },
      sunDirection: { value: new Vector3() },
      sunGlow: { value: 0 },
    },
    vertexShader,
    fragmentShader,
  })
  scene.add(new Mesh(geometry, material))
  const baked = new Map<string, WebGLRenderTarget>()
  const shown = { hour: -1, sunStrength: -1, sunDirection: new Vector3() }
  let shownTexture: Texture | null = null
  let generator: PMREMGenerator | null = null

  const bake = (renderer: WebGLRenderer, sky: SkyState) => {
    const { uniforms } = material
    uniforms.zenith.value.copy(sky.zenith)
    uniforms.horizon.value.copy(sky.horizon)
    uniforms.ground.value.copy(sky.groundFill)
    uniforms.sunColor.value.copy(sky.sun)
    uniforms.sunDirection.value.copy(sky.sunDirection)
    uniforms.sunGlow.value = Math.min(1, sky.sunStrength / 3)
    generator ??= new PMREMGenerator(renderer)
    return generator.fromScene(scene, 0, 0.1, 50)
  }

  return {
    read(renderer: WebGLRenderer, hour: number, sky: SkyState): Texture {
      if (shownTexture && shown.hour === hour && shown.sunStrength === sky.sunStrength && shown.sunDirection.equals(sky.sunDirection)) return shownTexture
      const key = keyOf(hour, sky)
      let target = baked.get(key)
      if (!target) {
        target = bake(renderer, sky)
        baked.set(key, target)
      }
      shown.hour = hour
      shown.sunStrength = sky.sunStrength
      shown.sunDirection.copy(sky.sunDirection)
      shownTexture = target.texture
      return shownTexture
    },
    dispose() {
      baked.forEach(target => target.dispose())
      baked.clear()
      shownTexture = null
      generator?.dispose()
      generator = null
      geometry.dispose()
      material.dispose()
    },
  }
}
