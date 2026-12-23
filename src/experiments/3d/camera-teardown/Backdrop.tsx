import { useEffect, useMemo } from 'react'
import { Color, ShaderMaterial, ShadowMaterial } from 'three'

const POOL_SIZE = 46
const SHADOW_PLANE_SIZE = 70

const PASS_CLIP_POSITION = 'varying vec4 clipPosition;'
const EDGE_FADE = `
  vec2 screenPosition = clipPosition.xy / clipPosition.w;
  float edgeFade = (1.0 - smoothstep(0.5, 1.0, screenPosition.x)) * smoothstep(-1.0, -0.6, screenPosition.y);
`

function createBackdropMaterials() {
  const lightPool = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { glowColor: { value: new Color('#e87436') } },
    vertexShader: `
      ${PASS_CLIP_POSITION}
      varying vec2 floorPosition;
      void main() {
        floorPosition = uv * 2.0 - 1.0;
        clipPosition = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = clipPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      ${PASS_CLIP_POSITION}
      varying vec2 floorPosition;
      void main() {
        ${EDGE_FADE}
        float glow = pow(0.5 + 0.5 * cos(min(length(floorPosition), 1.0) * 3.14159), 1.3);
        gl_FragColor = vec4(glowColor, glow * 0.62 * edgeFade);
        #include <colorspace_fragment>
      }
    `,
  })
  const shadow = new ShadowMaterial({ transparent: true, opacity: 0.32, color: '#3a0f02' })
  shadow.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PASS_CLIP_POSITION}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nclipPosition = gl_Position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PASS_CLIP_POSITION}`)
      .replace('#include <tonemapping_fragment>', `${EDGE_FADE}\ngl_FragColor.a *= edgeFade;\n#include <tonemapping_fragment>`)
  }
  return { lightPool, shadow }
}

export default function Backdrop() {
  const materials = useMemo(() => createBackdropMaterials(), [])

  useEffect(
    () => () => {
      materials.lightPool.dispose()
      materials.shadow.dispose()
    },
    [materials]
  )

  return (
    <group rotation-x={-Math.PI / 2}>
      <mesh position-z={-0.06} material={materials.lightPool} renderOrder={-2}>
        <planeGeometry args={[POOL_SIZE, POOL_SIZE]} />
      </mesh>
      <mesh receiveShadow position-z={-0.03} renderOrder={-1} material={materials.shadow}>
        <planeGeometry args={[SHADOW_PLANE_SIZE, SHADOW_PLANE_SIZE]} />
      </mesh>
    </group>
  )
}
