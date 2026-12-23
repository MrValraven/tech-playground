import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { ShaderMaterial, Vector2 } from 'three'
import { ambience } from './ambience'
import { PLINTH } from './terrain'

const HALF_SIZE = new Vector2((PLINTH.right - PLINTH.left) / 2, (PLINTH.front - PLINTH.back) / 2)
const MIDDLE_Z = (PLINTH.front + PLINTH.back) / 2
const SOFTNESS = 24

const createShadowMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { halfSize: { value: HALF_SIZE }, lean: { value: new Vector2() } },
    vertexShader: `
      varying vec2 spot;
      varying vec4 onScreen;
      void main() {
        spot = position.xy * vec2(1.0, -1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        onScreen = gl_Position;
      }`,
    fragmentShader: `
      uniform vec2 halfSize;
      uniform vec2 lean;
      varying vec2 spot;
      varying vec4 onScreen;
      float outside(vec2 place) {
        vec2 beyond = max(abs(place) - halfSize, 0.0);
        return length(beyond);
      }
      void main() {
        float contact = 1.0 - smoothstep(0.0, 5.5, outside(spot));
        float fallen = 1.0 - smoothstep(0.0, ${SOFTNESS.toFixed(1)}, outside(spot - lean));
        vec2 fromMiddle = abs(onScreen.xy / onScreen.w);
        float edgeFade = (1.0 - smoothstep(0.7, 0.99, fromMiddle.x)) * (1.0 - smoothstep(0.75, 0.99, fromMiddle.y));
        gl_FragColor = vec4(0.07, 0.035, 0.07, (contact * 0.45 + fallen * fallen * 0.55) * 0.5 * edgeFade);
      }`,
  })

export default function GroundShadow() {
  const material = useMemo(() => createShadowMaterial(), [])

  useEffect(() => () => material.dispose(), [material])

  useFrame(() => {
    const { sunDirection } = ambience.sky
    material.uniforms.lean.value.set(-sunDirection.x * 17, -sunDirection.z * 9)
  })

  return (
    <mesh position={[0, PLINTH.bottom - 1.16, MIDDLE_Z]} rotation-x={-Math.PI / 2} material={material} renderOrder={-1}>
      <planeGeometry args={[230, 210]} />
    </mesh>
  )
}
