import { useState } from 'react'
import ChoiceControl from '../../../components/stage/ChoiceControl'
import RangeControl from '../../../components/stage/RangeControl'
import Stage from '../../../components/stage/Stage'
import CameraDirector from '../../../components/portrait/studio/CameraDirector'
import { MOOD_CHOICES } from '../../../components/portrait/studio/moods'
import type { MoodName } from '../../../components/portrait/studio/moods'
import Studio from '../../../components/portrait/studio/Studio'
import { GLASSES_CHOICES, METAL_CHOICES, OUTFIT_CHOICES, STAGE_PALETTE } from './figure/palette'
import type { GlassesChoice, MetalName, OutfitName } from './figure/palette'
import Portrait from './Portrait'
import { CAMERA_VIEWS, VIEW_CHOICES } from './studio/cameraViews'
import type { ViewName } from './studio/cameraViews'
import { TIAGO_MOODS } from './studio/tiagoMoods'
import { openWorkshop } from './workshop'

export default function SelfPortrait() {
  const [parts] = useState(openWorkshop)
  const [outfit, setOutfit] = useState<OutfitName>('shirt')
  const [glasses, setGlasses] = useState<GlassesChoice>('on')
  const [metal, setMetal] = useState<MetalName>('silver')
  const [mood, setMood] = useState<MoodName>('window')
  const [view, setView] = useState<ViewName>('portrait')
  const [breeze, setBreeze] = useState(0.2)

  return (
    <Stage
      title="Tiago"
      description="Software engineer, community builder, silly goose. Move the pointer and his eyes follow it."
      background={STAGE_PALETTE.background}
      ink={STAGE_PALETTE.ink}
      accent={STAGE_PALETTE.accent}
      cameraPosition={CAMERA_VIEWS.portrait.position}
      cameraTarget={CAMERA_VIEWS.portrait.target}
      fieldOfView={27}
      minDistance={2.4}
      maxDistance={15}
      controls={
        <div className="flex flex-col gap-5">
          <ChoiceControl label="Clothes" value={outfit} choices={OUTFIT_CHOICES} onChange={setOutfit} />
          <ChoiceControl label="Glasses" value={glasses} choices={GLASSES_CHOICES} onChange={setGlasses} />
          <ChoiceControl label="Jewellery" value={metal} choices={METAL_CHOICES} onChange={setMetal} />
          <ChoiceControl label="Light" value={mood} choices={MOOD_CHOICES} onChange={setMood} />
          <ChoiceControl label="View" value={view} choices={VIEW_CHOICES} onChange={setView} />
          <RangeControl
            label="Breeze"
            value={breeze}
            min={0}
            max={1}
            step={0.05}
            formatValue={value => `${Math.round(value * 100)}%`}
            onChange={setBreeze}
          />
        </div>
      }
    >
      <Studio moods={TIAGO_MOODS} mood={mood} background={STAGE_PALETTE.background} />
      <CameraDirector views={CAMERA_VIEWS} view={view} />
      <Portrait parts={parts} outfit={outfit} metal={metal} hasGlasses={glasses === 'on'} breeze={breeze} />
    </Stage>
  )
}
