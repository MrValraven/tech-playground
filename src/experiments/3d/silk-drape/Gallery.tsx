import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Color, NoColorSpace, ShaderMaterial } from 'three'
import type { Object3D, SpotLight } from 'three'
import { KEY_LIGHT_POSITION, LIGHT_TARGET_HEIGHT } from './galleryLight'

const FLOOR_RADIUS = 4.2

const SCREEN_VERTEX_GLSL = /* glsl */ `
  varying vec2 vScreen;
  void main() {
    vScreen = position.xy;
    gl_Position = vec4(position.xy, 0.999, 1.0);
  }
`

function createFadeTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The gallery floor needs a 2D canvas context, and this browser refused to create one.')
  const gradient = context.createRadialGradient(256, 256, 0, 256, 256, 256)
  for (let stop = 0; stop <= 16; stop++) {
    const reach = stop / 16
    const share = Math.min(Math.max((0.94 - reach) / 0.78, 0), 1)
    const level = Math.round(share * share * (3 - 2 * share) * 255)
    gradient.addColorStop(reach, `rgb(${level}, ${level}, ${level})`)
  }
  context.fillStyle = gradient
  context.fillRect(0, 0, 512, 512)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = NoColorSpace
  return texture
}

function createGalleryAssets(background: string, glow: string) {
  const fade = createFadeTexture()
  return {
    fade,
    backdrop: new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        edgeColor: { value: new Color(background) },
        glowColor: { value: new Color(glow) },
      },
      vertexShader: SCREEN_VERTEX_GLSL,
      fragmentShader: /* glsl */ `
        varying vec2 vScreen;
        uniform vec3 edgeColor;
        uniform vec3 glowColor;
        void main() {
          float reach = length((vScreen - vec2(-0.05, 0.12)) * vec2(0.98, 0.92));
          float share = 1.0 - smoothstep(0.0, 1.0, reach);
          float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
          gl_FragColor = vec4(mix(edgeColor, glowColor, share * share), 1.0);
          #include <colorspace_fragment>
          gl_FragColor.rgb += grain / 200.0 * share;
        }
      `,
    }),
    edgeFade: new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      transparent: true,
      uniforms: { edgeColor: { value: new Color(background) } },
      vertexShader: SCREEN_VERTEX_GLSL,
      fragmentShader: /* glsl */ `
        varying vec2 vScreen;
        uniform vec3 edgeColor;
        void main() {
          gl_FragColor = vec4(edgeColor, smoothstep(0.62, 1.0, vScreen.x));
          #include <colorspace_fragment>
        }
      `,
    }),
  }
}

interface GalleryProps {
  background: string
  glow: string
}

export default function Gallery({ background, glow }: GalleryProps) {
  const assets = useMemo(() => createGalleryAssets(background, glow), [background, glow])
  const keyLightRef = useRef<SpotLight>(null)
  const rimLightRef = useRef<SpotLight>(null)
  const targetRef = useRef<Object3D>(null)

  useEffect(() => {
    const target = targetRef.current
    if (!target) return
    for (const light of [keyLightRef.current, rimLightRef.current]) {
      if (light) light.target = target
    }
  }, [])

  useEffect(
    () => () => {
      assets.fade.dispose()
      assets.backdrop.dispose()
      assets.edgeFade.dispose()
    },
    [assets],
  )

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-10} material={assets.backdrop}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh receiveShadow rotation-x={-Math.PI / 2}>
        <circleGeometry args={[FLOOR_RADIUS, 96]} />
        <MeshReflectorMaterial
          color="#452440"
          roughness={0.85}
          metalness={0}
          envMapIntensity={0.5}
          alphaMap={assets.fade}
          transparent
          resolution={768}
          blur={[260, 90]}
          mixBlur={1.6}
          mixStrength={2.2}
          mirror={0.35}
          depthScale={0.9}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.2}
        />
      </mesh>
      <mesh frustumCulled={false} renderOrder={100} material={assets.edgeFade}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <object3D ref={targetRef} position={[0, LIGHT_TARGET_HEIGHT, 0]} />
      <spotLight
        ref={keyLightRef}
        castShadow
        position={KEY_LIGHT_POSITION}
        angle={0.42}
        penumbra={0.85}
        decay={0}
        intensity={4.2}
        color="#ffeed8"
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={4}
        shadow-camera-far={14}
        shadow-bias={-0.0004}
        shadow-normalBias={0.022}
        shadow-radius={2.4}
      />
      <spotLight
        ref={rimLightRef}
        position={[4.8, 4.2, -4.6]}
        angle={0.5}
        penumbra={1}
        decay={0}
        intensity={1.05}
        color="#ffb9c4"
      />
      <Environment resolution={512} frames={1}>
        <color attach="background" args={['#170912']} />
        <Lightformer form="rect" intensity={3.2} color="#fff1df" position={[-7, 5, 3]} scale={[3, 9, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#ffe6d2" position={[0, 9, 0]} scale={[7, 5, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#ff9db0" position={[8, 3, -4]} scale={[2, 8, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#d9e6ff" position={[3, 3.5, 9]} scale={[2.2, 6, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#a04a6c" position={[0, 0.5, -9]} scale={[14, 4, 1]} />
      </Environment>
    </>
  )
}
