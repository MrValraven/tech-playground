import { useEffect, useState } from 'react'
import ActionButton from '../../../components/stage/ActionButton'
import ChoiceControl from '../../../components/stage/ChoiceControl'
import RangeControl from '../../../components/stage/RangeControl'
import Stage from '../../../components/stage/Stage'
import Cloth from './Cloth'
import { createClothSession } from './clothSession'
import { FABRIC_CHOICES } from './fabrics'
import type { FabricName } from './fabrics'
import { FORM_CHOICES } from './formFields'
import type { FormName } from './formFields'
import Forms from './Forms'
import Gallery from './Gallery'

const BACKGROUND = '#24101f'
const GLOW = '#6b2a4c'

export default function SilkDrape() {
  const [form, setForm] = useState<FormName>('sphere')
  const [fabric, setFabric] = useState<FabricName>('silk')
  const [wind, setWind] = useState(0)
  const [session] = useState(createClothSession)

  useEffect(() => session.start(), [session])
  useEffect(() => session.send({ type: 'fabric', fabric }), [session, fabric])
  useEffect(() => session.send({ type: 'form', form }), [session, form])
  useEffect(() => session.send({ type: 'wind', strength: wind }), [session, wind])

  return (
    <Stage
      title="Silk drape"
      description="A printed square falls over polished stone and finds its own folds. Take hold of the cloth anywhere and pull, or drag the empty space to look around it."
      background={BACKGROUND}
      ink="#f6e9ea"
      accent="#8fd0bd"
      cameraPosition={[2.2, 2.45, 7]}
      cameraTarget={[0.05, 1.08, 0]}
      fieldOfView={30}
      minDistance={2.6}
      maxDistance={13}
      maxPolarAngle={Math.PI * 0.485}
      controls={
        <div className="flex flex-col gap-5">
          <ChoiceControl label="Form" value={form} choices={FORM_CHOICES} onChange={setForm} />
          <ChoiceControl label="Fabric" value={fabric} choices={FABRIC_CHOICES} onChange={setFabric} />
          <RangeControl
            label="Wind"
            value={wind}
            min={0}
            max={1}
            step={0.01}
            formatValue={value => (value === 0 ? 'Still' : `${Math.round(value * 100)}%`)}
            onChange={setWind}
          />
          <ActionButton onClick={() => session.send({ type: 'drop' })}>Drop again</ActionButton>
        </div>
      }
    >
      <Gallery background={BACKGROUND} glow={GLOW} />
      <Forms form={form} />
      <Cloth session={session} fabric={fabric} form={form} />
    </Stage>
  )
}
