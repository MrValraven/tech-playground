import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial } from 'three'
import type { LineSegments, Mesh } from 'three'
import { ambience } from './ambience'
import { createRandom, randomBetween } from './random'
import { PLINTH, QUAY_EDGE, ROAD_HALF_WIDTH, acrossStreet, groundHeight } from './terrain'

const DROP_COUNT = 9000
const RIPPLE_COUNT = 1500
const RAIN_CEILING = 34

const sharedUniforms = () => ({
  elapsed: ambience.elapsed,
  wetness: ambience.wetness,
  tint: { value: new Color() },
})

function createStreaks() {
  const random = createRandom(312)
  const positions = new Float32Array(DROP_COUNT * 6)
  const drops = new Float32Array(DROP_COUNT * 8)
  for (let drop = 0; drop < DROP_COUNT; drop++) {
    const x = randomBetween(random, PLINTH.left, PLINTH.right)
    const z = randomBetween(random, PLINTH.back, PLINTH.front)
    const floor = groundHeight(x, z)
    const phase = random()
    const pace = randomBetween(random, 0.85, 1.25)
    for (const end of [0, 1]) {
      positions.set([x, floor, z], (drop * 2 + end) * 3)
      drops.set([phase, pace, end * randomBetween(random, 0.5, 0.95), floor], (drop * 2 + end) * 4)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('drop', new BufferAttribute(drops, 4))
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: sharedUniforms(),
    vertexShader: `
      attribute vec4 drop;
      uniform float elapsed;
      varying float fade;
      void main() {
        float travel = ${RAIN_CEILING.toFixed(1)} - drop.w;
        float fallen = fract(drop.x + elapsed * drop.y * 17.0 / travel);
        vec3 spot = vec3(position.x, ${RAIN_CEILING.toFixed(1)} - fallen * travel + drop.z, position.z);
        fade = smoothstep(0.0, 0.12, fallen) * (1.0 - drop.z * 0.9);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(spot, 1.0);
      }`,
    fragmentShader: `
      uniform float wetness;
      uniform vec3 tint;
      varying float fade;
      void main() {
        gl_FragColor = vec4(tint, fade * wetness * 0.42);
      }`,
  })
  return { geometry, material }
}

function createRipples() {
  const random = createRandom(97)
  const geometry = new InstancedBufferGeometry()
  const corners = new Float32Array([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, -1, 0, -1])
  geometry.setAttribute('position', new BufferAttribute(corners, 3))
  const spots = new Float32Array(RIPPLE_COUNT * 4)
  for (let ripple = 0; ripple < RIPPLE_COUNT; ripple++) {
    const x = randomBetween(random, PLINTH.left + 0.4, PLINTH.right - 0.4)
    if (ripple % 3 === 0) {
      const spot = acrossStreet(x, randomBetween(random, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH), 0.09)
      spots.set([spot.x, spot.y, spot.z, random()], ripple * 4)
    } else {
      const z = ripple % 3 === 1 ? randomBetween(random, 21, QUAY_EDGE - 0.3) : randomBetween(random, QUAY_EDGE + 0.3, PLINTH.front - 0.3)
      spots.set([x, groundHeight(x, z) + 0.08, z, random()], ripple * 4)
    }
  }
  geometry.setAttribute('spot', new InstancedBufferAttribute(spots, 4))
  geometry.instanceCount = RIPPLE_COUNT
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: sharedUniforms(),
    vertexShader: `
      attribute vec4 spot;
      uniform float elapsed;
      varying vec2 corner;
      varying float age;
      void main() {
        corner = position.xz;
        age = fract(spot.w + elapsed * 1.7);
        vec3 place = spot.xyz + position * (0.03 + age * 0.17);
        place.y += position.x * 0.2 * 0.1;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
      }`,
    fragmentShader: `
      uniform float wetness;
      uniform vec3 tint;
      varying vec2 corner;
      varying float age;
      void main() {
        float reach = length(corner);
        float ring = smoothstep(0.62, 0.82, reach) * smoothstep(1.0, 0.86, reach);
        gl_FragColor = vec4(tint, ring * (1.0 - age) * wetness * 0.7);
      }`,
  })
  return { geometry, material }
}

const DAY_TINT = new Color('#ffffff')
const NIGHT_TINT = new Color('#b9c8ec')

export default function Rain() {
  const streaks = useMemo(() => createStreaks(), [])
  const ripples = useMemo(() => createRipples(), [])
  const streaksRef = useRef<LineSegments>(null)
  const ripplesRef = useRef<Mesh>(null)

  useEffect(
    () => () => {
      for (const { geometry, material } of [streaks, ripples]) {
        geometry.dispose()
        material.dispose()
      }
    },
    [streaks, ripples]
  )

  useFrame(() => {
    const isVisible = ambience.wetness.value > 0.02
    for (const { material } of [streaks, ripples]) {
      material.uniforms.tint.value.lerpColors(DAY_TINT, NIGHT_TINT, ambience.sky.nightShare)
    }
    if (streaksRef.current) streaksRef.current.visible = isVisible
    if (ripplesRef.current) ripplesRef.current.visible = isVisible
  })

  return (
    <>
      <lineSegments ref={streaksRef} frustumCulled={false} renderOrder={4} geometry={streaks.geometry} material={streaks.material} />
      <mesh ref={ripplesRef} frustumCulled={false} renderOrder={3} geometry={ripples.geometry} material={ripples.material} />
    </>
  )
}
