import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Suspense, use, useRef, useState } from 'react'
import { SceneReadyContext } from '../page/sceneReadyContext'
import CalloutOverlay from './CalloutOverlay'
import CalloutProjector from './CalloutProjector'
import FirstFrameSignal from './FirstFrameSignal'
import StageFrame from './StageFrame'
import type { StageFrameProps } from './StageFrame'
import { CalloutContext, createCalloutRegistry } from './calloutRegistry'

type Point = [number, number, number]

interface StageProps extends Omit<StageFrameProps, 'graphicsProblem'> {
  cameraPosition: Point
  cameraTarget?: Point
  fieldOfView?: number
  minDistance?: number
  maxDistance?: number
  maxPolarAngle?: number
}

const isWebGlAvailable = Boolean(document.createElement('canvas').getContext('webgl2'))
const graphicsProblem = isWebGlAvailable
  ? null
  : 'This piece needs WebGL 2, and this browser has it turned off or does not support it. Turn on hardware acceleration in the browser settings and reload.'

export default function Stage({
  cameraPosition,
  cameraTarget = [0, 0, 0],
  fieldOfView = 32,
  minDistance = 4,
  maxDistance = 80,
  maxPolarAngle = Math.PI * 0.49,
  children,
  ...frame
}: StageProps) {
  const [calloutRegistry] = useState(createCalloutRegistry)
  const markSceneReady = use(SceneReadyContext)
  const overlayRef = useRef<HTMLDivElement>(null)

  return (
    <StageFrame {...frame} graphicsProblem={graphicsProblem}>
      <CalloutContext value={calloutRegistry}>
        <Canvas
          shadows="percentage"
          dpr={[1, 2]}
          camera={{ position: cameraPosition, fov: fieldOfView, near: 0.1, far: 400 }}
          aria-label={`${frame.title}, interactive 3D view. Drag to orbit, scroll to zoom.`}
          role="img"
        >
          <color attach="background" args={[frame.background]} />
          <Suspense fallback={null}>
            {children}
            <FirstFrameSignal onVisible={markSceneReady} />
          </Suspense>
          <CalloutProjector overlayRef={overlayRef} />
          <OrbitControls
            makeDefault
            enableDamping
            target={cameraTarget}
            minDistance={minDistance}
            maxDistance={maxDistance}
            maxPolarAngle={maxPolarAngle}
          />
        </Canvas>
        <div ref={overlayRef}>
          <CalloutOverlay registry={calloutRegistry} />
        </div>
      </CalloutContext>
    </StageFrame>
  )
}
