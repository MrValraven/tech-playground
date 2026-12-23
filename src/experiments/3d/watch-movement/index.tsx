import { useState } from 'react'
import RangeControl from '../../../components/stage/RangeControl'
import Stage from '../../../components/stage/Stage'
import StudioLighting from '../../../components/stage/StudioLighting'
import ToggleControl from '../../../components/stage/ToggleControl'
import Movement from './Movement'

export default function WatchMovement() {
  const [explosion, setExplosion] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [hasBridges, setHasBridges] = useState(true)
  const [hasLabels, setHasLabels] = useState(false)

  return (
    <Stage
      title="Watch movement"
      description="A mechanical calibre with a working gear train. Every tooth count is real: the escapement ticks five times a second and drives the fourth wheel round once a minute."
      background="#10292b"
      ink="#e9f0ec"
      accent="#f0b95a"
      cameraPosition={[12, 34, 42]}
      cameraTarget={[0, 1.5, 0]}
      fieldOfView={32}
      minDistance={14}
      maxDistance={110}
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
            label="Speed"
            value={speed}
            min={0}
            max={2}
            step={0.05}
            formatValue={value => (value === 0 ? 'Stopped' : `${value.toFixed(2)}×`)}
            onChange={setSpeed}
          />
          <ToggleControl label="Bridges" isOn={hasBridges} onChange={setHasBridges} />
          <ToggleControl label="Part names" isOn={hasLabels} onChange={setHasLabels} />
        </div>
      }
    >
      <StudioLighting shadowRadius={22} />
      <Movement explosion={explosion} speed={speed} hasBridges={hasBridges} hasLabels={hasLabels} />
    </Stage>
  )
}
