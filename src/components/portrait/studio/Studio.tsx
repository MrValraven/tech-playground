import { Environment, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ACESFilmicToneMapping, AgXToneMapping, Color, MathUtils, Vector3 } from 'three'
import type { Object3D, SpotLight } from 'three'
import { catchlightUniforms } from '../eyes/eyeMaterial'
import { createBackdropMaterial } from './backdropMaterial'
import type { MoodLook } from './moods'

interface StudioProps<Name extends string> {
  moods: Record<Name, MoodLook>
  mood: Name
  background: string
}

const targetColor = new Color()
const targetPlace = new Vector3()

function approachLight(light: SpotLight | null, look: MoodLook['key'], share: number) {
  if (!light) return
  light.color.lerp(targetColor.set(look.color), share)
  light.intensity = MathUtils.lerp(light.intensity, look.intensity, share)
  light.position.lerp(targetPlace.set(...look.position), share)
}

export default function Studio<Name extends string>({ moods, mood, background }: StudioProps<Name>) {
  const look = moods[mood]
  const [firstLook] = useState(look)
  const get = useThree(state => state.get)
  const keyRef = useRef<SpotLight>(null)
  const rimRef = useRef<SpotLight>(null)
  const edgeRef = useRef<SpotLight>(null)
  const aimRef = useRef<Object3D>(null)
  const backdrop = useMemo(() => createBackdropMaterial(background, firstLook.glow), [background, firstLook])

  useEffect(() => () => backdrop.material.dispose(), [backdrop])

  useEffect(() => {
    const { gl } = get()
    gl.toneMapping = AgXToneMapping
    gl.toneMappingExposure = 1.25
    return () => {
      gl.toneMapping = ACESFilmicToneMapping
      gl.toneMappingExposure = 1
    }
  }, [get])

  useEffect(() => {
    const lightRefs: RefObject<SpotLight | null>[] = [keyRef, rimRef, edgeRef]
    for (const { current: light } of lightRefs) {
      if (light && aimRef.current) light.target = aimRef.current
    }
  }, [])

  useFrame((_, delta) => {
    const share = 1 - Math.exp(-delta * 3.2)
    approachLight(keyRef.current, look.key, share)
    approachLight(rimRef.current, look.rim, share)
    approachLight(edgeRef.current, look.edge, share)
    backdrop.glow.value.lerp(targetColor.set(look.glow), share)
    targetColor.set(look.catchlight).multiplyScalar(look.catchlightStrength)
    catchlightUniforms.catchlightColor.value.lerp(targetColor, share)
    targetPlace.set(look.key.position[0] * 0.75, look.key.position[1] * 0.85, look.key.position[2]).normalize()
    catchlightUniforms.catchlightDirection.value.lerp(targetPlace, share).normalize()
  })

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-10} material={backdrop.material}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <object3D ref={aimRef} position={[0, -2, 0]} />
      <spotLight
        ref={keyRef}
        castShadow
        position={firstLook.key.position}
        angle={0.4}
        penumbra={1}
        decay={0}
        intensity={firstLook.key.intensity}
        color={firstLook.key.color}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={4}
        shadow-camera-far={24}
        shadow-bias={-0.0004}
        shadow-normalBias={0.018}
        shadow-radius={2.6}
      />
      <spotLight
        ref={rimRef}
        position={firstLook.rim.position}
        angle={0.55}
        penumbra={1}
        decay={0}
        intensity={firstLook.rim.intensity}
        color={firstLook.rim.color}
      />
      <spotLight
        ref={edgeRef}
        position={firstLook.edge.position}
        angle={0.55}
        penumbra={1}
        decay={0}
        intensity={firstLook.edge.intensity}
        color={firstLook.edge.color}
      />
      <Environment key={mood} resolution={512} frames={1}>
        <color attach="background" args={[look.ambient]} />
        {look.panels.map(({ color, intensity, position, scale }) => (
          <Lightformer
            key={position.join()}
            form="rect"
            color={color}
            intensity={intensity}
            position={position}
            scale={scale}
          />
        ))}
      </Environment>
    </>
  )
}
