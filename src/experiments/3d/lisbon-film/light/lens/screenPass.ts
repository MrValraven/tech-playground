import { BufferGeometry, Float32BufferAttribute, GLSL3, Mesh, NoBlending, OrthographicCamera, ShaderMaterial } from 'three'
import type { IUniform, WebGLRenderer, WebGLRenderTarget } from 'three'

const vertexShader = `
  out vec2 spot;
  void main() {
    spot = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`

const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)

export type Uniforms = Record<string, IUniform>

export interface ScreenPass {
  uniforms: Uniforms
  draw: (renderer: WebGLRenderer, target: WebGLRenderTarget | null) => void
  dispose: () => void
}

export function createScreenPass(name: string, fragmentShader: string, uniforms: Uniforms): ScreenPass {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const material = new ShaderMaterial({
    name,
    glslVersion: GLSL3,
    vertexShader,
    fragmentShader,
    uniforms,
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false

  return {
    uniforms,
    draw(renderer, target) {
      renderer.setRenderTarget(target)
      renderer.render(mesh, camera)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
