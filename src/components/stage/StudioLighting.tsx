import { Environment, Lightformer } from '@react-three/drei'

interface StudioLightingProps {
  intensity?: number
  keyColor?: string
  fillColor?: string
  ambientColor?: string
  shadowRadius?: number
}

export default function StudioLighting({
  intensity = 1,
  keyColor = '#fff4e2',
  fillColor = '#cfe0ff',
  ambientColor = '#565c63',
  shadowRadius = 18,
}: StudioLightingProps) {
  return (
    <>
      <directionalLight
        castShadow
        position={[shadowRadius * 0.7, shadowRadius * 1.6, shadowRadius * 0.8]}
        intensity={2.2 * intensity}
        color={keyColor}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-shadowRadius}
        shadow-camera-right={shadowRadius}
        shadow-camera-top={shadowRadius}
        shadow-camera-bottom={-shadowRadius}
        shadow-camera-near={0.5}
        shadow-camera-far={shadowRadius * 5}
      />
      <Environment resolution={512} frames={1}>
        <color attach="background" args={[ambientColor]} />
        <Lightformer
          form="rect"
          intensity={2.6 * intensity}
          color={keyColor}
          position={[0, 9, -4]}
          scale={[16, 7, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.5 * intensity}
          color="#ffffff"
          position={[4, 4, -10]}
          scale={[7, 5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.8 * intensity}
          color={fillColor}
          position={[-10, 4, 0]}
          scale={[9, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.4 * intensity}
          color={keyColor}
          position={[10, 4, -2]}
          scale={[7, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1 * intensity}
          color="#ffffff"
          position={[0, 3, 10]}
          scale={[16, 2, 1]}
        />
      </Environment>
    </>
  )
}
