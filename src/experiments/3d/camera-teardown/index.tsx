import { useState } from 'react'
import ActionButton from '../../../components/stage/ActionButton'
import ChoiceControl from '../../../components/stage/ChoiceControl'
import RangeControl from '../../../components/stage/RangeControl'
import Stage from '../../../components/stage/Stage'
import ToggleControl from '../../../components/stage/ToggleControl'
import Backdrop from './Backdrop'
import CameraAssembly from './CameraAssembly'
import CameraLighting from './CameraLighting'
import { APERTURE_STOPS } from './dimensions'
import type { BodyFinish } from './finishes'

const BACKGROUND = '#963714'

const BODY_FINISH_CHOICES = [
  { value: 'silver', label: 'Silver' },
  { value: 'black', label: 'Black' },
  { value: 'olive', label: 'Olive' },
] as const

export default function CameraTeardown() {
  const [explosion, setExplosion] = useState(0)
  const [apertureStop, setApertureStop] = useState(3)
  const [exposureCount, setExposureCount] = useState(0)
  const [bodyFinish, setBodyFinish] = useState<BodyFinish>('silver')
  const [hasLabels, setHasLabels] = useState(false)

  return (
    <Stage
      title="Rangefinder camera"
      description="A 35 mm camera that comes apart along its lens axis. The iris closes with ten real blades, and the shutter runs in slow motion so you can follow both curtains."
      background={BACKGROUND}
      ink="#fff6ec"
      accent="#ffc46b"
      cameraPosition={[16, 16.5, 30.5]}
      cameraTarget={[0, 3.4, 0]}
      fieldOfView={26}
      minDistance={8}
      maxDistance={70}
      controls={
        <div className="flex flex-col gap-5">
          <RangeControl
            label="Exploded view"
            value={explosion}
            min={0}
            max={1}
            step={0.01}
            formatValue={value => `${Math.round(value * 100)}%`}
            onChange={setExplosion}
          />
          <RangeControl
            label="Aperture"
            value={apertureStop}
            min={0}
            max={APERTURE_STOPS.length - 1}
            step={1}
            formatValue={stop => `f/${APERTURE_STOPS[stop]}`}
            onChange={setApertureStop}
          />
          <ChoiceControl
            label="Body finish"
            value={bodyFinish}
            choices={BODY_FINISH_CHOICES}
            onChange={setBodyFinish}
          />
          <ToggleControl label="Part names" isOn={hasLabels} onChange={setHasLabels} />
          <ActionButton onClick={() => setExposureCount(count => count + 1)}>Fire shutter</ActionButton>
        </div>
      }
    >
      <CameraLighting />
      <Backdrop />
      <CameraAssembly
        explosion={explosion}
        apertureStop={apertureStop}
        exposureCount={exposureCount}
        bodyFinish={bodyFinish}
        hasLabels={hasLabels}
      />
    </Stage>
  )
}
