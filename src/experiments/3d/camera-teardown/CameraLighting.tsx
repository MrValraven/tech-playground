import { Environment, Lightformer } from '@react-three/drei'

const SHADOW_REACH = 16

export default function CameraLighting() {
  return (
    <>
      <directionalLight
        castShadow
        position={[6, 27, 13]}
        intensity={2.1}
        color="#fff1de"
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0001}
        shadow-normalBias={0.008}
        shadow-camera-left={-SHADOW_REACH}
        shadow-camera-right={SHADOW_REACH}
        shadow-camera-top={SHADOW_REACH}
        shadow-camera-bottom={-SHADOW_REACH}
        shadow-camera-near={1}
        shadow-camera-far={70}
      />
      <directionalLight position={[16, 9, -14]} intensity={1.5} color="#ffd0a0" />
      <Environment resolution={512} frames={1}>
        <color attach="background" args={['#6b5a50']} />
        <Lightformer form="rect" intensity={3.2} color="#fff4e6" position={[0, 9, -2]} scale={[18, 8, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[-9, 4, 6]} scale={[7, 7, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#e4ecff" position={[10, 3, 3]} scale={[4, 9, 1]} />
        <Lightformer form="rect" intensity={1.7} color="#ffffff" position={[3, 5.5, 9]} scale={[9, 2.4, 1]} />
        <Lightformer form="rect" intensity={1.15} color="#fff1e2" position={[0, 0.6, 10]} scale={[18, 3.4, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#ffffff" position={[4, 4, -10]} scale={[9, 5, 1]} />
        <Lightformer form="rect" intensity={1} color="#fff1e2" position={[0, 0.6, -10]} scale={[18, 3.6, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#e8763a" position={[0, -8, 0]} scale={[24, 24, 1]} />
      </Environment>
    </>
  )
}
