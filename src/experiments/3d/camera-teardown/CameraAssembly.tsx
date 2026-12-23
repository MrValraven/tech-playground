import { ContactShadows } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'
import Callout from '../../../components/stage/Callout'
import BackPlate from './BackPlate'
import BatteryPack from './BatteryPack'
import BodyShell from './BodyShell'
import CircuitBoard from './CircuitBoard'
import { BODY, LENS_AXIS } from './dimensions'
import ExplodingLayer from './ExplodingLayer'
import type { LayerLabel } from './ExplodingLayer'
import type { BodyFinish } from './finishes'
import { EXPLODED_POSE, LABELLED_POSE, TRAVEL } from './layout'
import LensAssembly from './LensAssembly'
import SensorUnit from './SensorUnit'
import { SHUTTER_CYCLE_SECONDS } from './shutterCycle'
import ShutterUnit from './ShutterUnit'

const COMFORTABLE_ASPECT = 0.96

interface CameraAssemblyProps {
  explosion: number
  apertureStop: number
  exposureCount: number
  bodyFinish: BodyFinish
  hasLabels: boolean
}

export default function CameraAssembly({
  explosion,
  apertureStop,
  exposureCount,
  bodyFinish,
  hasLabels,
}: CameraAssemblyProps) {
  const assemblyRef = useRef<Group>(null)
  const shutterTimeRef = useRef(SHUTTER_CYCLE_SECONDS)
  const handledExposureRef = useRef(exposureCount)
  const pose = hasLabels ? LABELLED_POSE : EXPLODED_POSE
  const named = (text: string, x: number, y: number, z: number): LayerLabel | undefined =>
    hasLabels ? { text, at: [x, y, z] } : undefined

  useFrame(({ size }, elapsed) => {
    const frameTime = Math.min(elapsed, 0.1)
    if (handledExposureRef.current !== exposureCount) {
      handledExposureRef.current = exposureCount
      if (shutterTimeRef.current >= SHUTTER_CYCLE_SECONDS) shutterTimeRef.current = 0
    }
    shutterTimeRef.current = Math.min(shutterTimeRef.current + frameTime, SHUTTER_CYCLE_SECONDS)
    if (!assemblyRef.current) return
    const { position, rotation, scale } = assemblyRef.current
    const widthShare = Math.min(1, size.width / size.height / COMFORTABLE_ASPECT)
    const fittedScale = widthShare * MathUtils.lerp(1, pose.scale, explosion)
    scale.setScalar(MathUtils.damp(scale.x, fittedScale, 6, frameTime))
    rotation.y = MathUtils.damp(rotation.y, pose.turn * explosion, 6, frameTime)
    position.x = MathUtils.damp(position.x, pose.shiftX * explosion, 6, frameTime)
    position.y = MathUtils.damp(position.y, pose.shiftY * explosion, 6, frameTime)
  })

  return (
    <>
      <ContactShadows
        position={[0, -0.02, 0]}
        scale={34}
        resolution={1024}
        blur={1.8}
        far={1.8}
        opacity={0.9 - explosion * 0.3}
        frames={120}
      />
      <group ref={assemblyRef}>
        <BodyShell bodyFinish={bodyFinish} shutterTimeRef={shutterTimeRef} />
        <group position={[LENS_AXIS.x, LENS_AXIS.y, 0]}>
          <LensAssembly explosion={explosion} apertureStop={apertureStop} hasLabels={hasLabels} />
          <ExplodingLayer travel={TRAVEL.shutter} explosion={explosion} label={named('Shutter curtains', 1, 2.35, 0.3)}>
            <ShutterUnit shutterTimeRef={shutterTimeRef} />
          </ExplodingLayer>
          <ExplodingLayer travel={TRAVEL.sensor} explosion={explosion} label={named('Image sensor', 1.6, 2.15, -0.3)}>
            <SensorUnit />
          </ExplodingLayer>
        </group>
        <ExplodingLayer travel={TRAVEL.battery} explosion={explosion} label={named('Battery', -4.7, 5.1, 0.2)}>
          <group position={[-4.7, 3.1, 0]}>
            <BatteryPack />
          </group>
        </ExplodingLayer>
        <ExplodingLayer travel={TRAVEL.board} explosion={explosion} label={named('Main board', 4, 5.5, -0.7)}>
          <group position-y={LENS_AXIS.y}>
            <CircuitBoard />
          </group>
        </ExplodingLayer>
        <ExplodingLayer travel={TRAVEL.back} explosion={explosion} label={named('Back plate and screen', 6, 5.6, -1.2)}>
          <BackPlate apertureStop={apertureStop} />
        </ExplodingLayer>
        {hasLabels && <Callout position={[6.6, BODY.housingTop, 0]} text="Body shell" />}
      </group>
    </>
  )
}
