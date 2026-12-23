import { useState } from 'react'
import RangeControl from '../../../components/stage/RangeControl'
import Stage from '../../../components/stage/Stage'
import StudioLighting from '../../../components/stage/StudioLighting'
import ToggleControl from '../../../components/stage/ToggleControl'
import { EARTH_GRAVITY, MAXIMUM_MARBLES } from './dimensions'
import { PALETTE } from './finishes'
import { JUPITER_GRAVITY, MOON_GRAVITY, describeGravity } from './gravityNames'
import MarbleRun from './MarbleRun'

export default function MarbleRunPiece() {
  const [marbleCount, setMarbleCount] = useState(14)
  const [gravity, setGravity] = useState(EARTH_GRAVITY)
  const [speed, setSpeed] = useState(1)
  const [isFollowing, setIsFollowing] = useState(false)

  return (
    <Stage
      title="Marble run"
      description="Glass and steel marbles roll down bent wire rails, circle a glass bowl and drop through three ramps. The wheel lifts each one back to the top."
      background={PALETTE.sky}
      ink={PALETTE.ink}
      accent={PALETTE.lacquer}
      cameraPosition={[7.6, 9.4, 23.8]}
      cameraTarget={[0, 4.6, -0.9]}
      fieldOfView={30}
      minDistance={5}
      maxDistance={60}
      controls={
        <div className="flex flex-col gap-5">
          <RangeControl
            label="Marbles"
            value={marbleCount}
            min={1}
            max={MAXIMUM_MARBLES}
            step={1}
            onChange={setMarbleCount}
          />
          <RangeControl
            label="Gravity"
            value={gravity}
            min={MOON_GRAVITY}
            max={JUPITER_GRAVITY}
            step={0.1}
            formatValue={describeGravity}
            onChange={setGravity}
          />
          <RangeControl
            label="Speed"
            value={speed}
            min={0.05}
            max={2}
            step={0.05}
            formatValue={value => `${value.toFixed(2)}×`}
            onChange={setSpeed}
          />
          <ToggleControl label="Follow a marble" isOn={isFollowing} onChange={setIsFollowing} />
        </div>
      }
    >
      <StudioLighting shadowRadius={15} ambientColor="#748b9a" />
      <MarbleRun marbleCount={marbleCount} gravity={gravity} speed={speed} isFollowing={isFollowing} />
    </Stage>
  )
}
