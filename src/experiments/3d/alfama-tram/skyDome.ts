import { BackSide, Color, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import type { Texture, WebGLRenderTarget, WebGLRenderer } from 'three'
import type { SkyState } from './daylight'

export function createSkyDome() {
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
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 ground;
      uniform vec3 sunColor;
      uniform vec3 sunDirection;
      uniform float sunGlow;
      varying vec3 direction;
      void main() {
        vec3 heading = normalize(direction);
        float height = heading.y;
        vec3 color = mix(horizon, zenith, pow(clamp(height, 0.0, 1.0), 0.55));
        color = mix(color, ground, smoothstep(0.02, -0.12, height));
        float sunward = max(dot(heading, sunDirection), 0.0);
        color += sunColor * (pow(sunward, 8.0) * 0.6 + pow(sunward, 90.0) * 5.0) * sunGlow;
        gl_FragColor = vec4(color, 1.0);
      }`,
  })
  scene.add(new Mesh(geometry, material))
  let generator: PMREMGenerator | null = null
  let target: WebGLRenderTarget | null = null

  return {
    bake(renderer: WebGLRenderer, sky: SkyState): Texture {
      const { zenith, horizon, ground, sunColor, sunDirection, sunGlow } = material.uniforms
      zenith.value.copy(sky.zenith)
      horizon.value.copy(sky.horizon)
      ground.value.copy(sky.groundFill)
      sunColor.value.copy(sky.sun)
      sunDirection.value.copy(sky.sunDirection)
      sunGlow.value = Math.min(1, sky.sunStrength / 3)
      generator ??= new PMREMGenerator(renderer)
      const nextTarget = generator.fromScene(scene, 0, 0.1, 50)
      target?.dispose()
      target = nextTarget
      return nextTarget.texture
    },
    dispose() {
      target?.dispose()
      generator?.dispose()
      target = null
      generator = null
      geometry.dispose()
      material.dispose()
    },
  }
}
