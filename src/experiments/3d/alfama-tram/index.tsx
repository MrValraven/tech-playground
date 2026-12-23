import { useState } from 'react'
import ChoiceControl from '../../../components/stage/ChoiceControl'
import RangeControl from '../../../components/stage/RangeControl'
import Stage from '../../../components/stage/Stage'
import ToggleControl from '../../../components/stage/ToggleControl'
import Atmosphere from './Atmosphere'
import CityBlock from './CityBlock'
import { FIRST_HOUR, LAST_HOUR, formatHour, stagePalette } from './daylight'
import Festas from './festas/Festas'
import GroundShadow from './GroundShadow'
import { useAlfamaMusic } from './music/useAlfamaMusic'
import StreetLife from './people/StreetLife'
import Rain from './Rain'
import Riverside from './riverside/Riverside'
import Tram from './Tram'
import ViewpointRig from './ViewpointRig'
import { viewpointChoices, viewpoints } from './viewpoints'
import type { ViewpointName } from './viewpoints'

const percent = (value: number) => (value === 0 ? 'Still' : `${Math.round(value * 100)}%`)

export default function Alfama() {
  const [viewpoint, setViewpoint] = useState<ViewpointName>('hill')
  const [flightRequest, setFlightRequest] = useState(0)
  const [hour, setHour] = useState(18.75)
  const [tramSpeed, setTramSpeed] = useState(1)
  const [breeze, setBreeze] = useState(0.45)
  const [crowd, setCrowd] = useState(0.7)
  const [traffic, setTraffic] = useState(0.6)
  const [isRaining, setIsRaining] = useState(false)
  const { isMusicOn, musicProblem, setIsMusicOn } = useAlfamaMusic()
  const visit = (destination: ViewpointName) => {
    setViewpoint(destination)
    setFlightRequest(request => request + 1)
  }
  const { background, ink, accent } = stagePalette(hour, isRaining)

  return (
    <div className="h-full [&_h1]:transition-colors [&_h1]:duration-500 [&>div>div]:transition-colors [&>div>div]:duration-500">
      <Stage
        title="Alfama"
        description="A Lisbon hillside from the Tejo to the castle, with the 28 climbing through the middle. Move the sun and the whole neighbourhood changes with it."
        background={background}
        ink={ink}
        accent={accent}
        cameraPosition={viewpoints.hill.camera}
        cameraTarget={viewpoints.hill.target}
        fieldOfView={24}
        minDistance={3}
        maxDistance={340}
        controls={
          <div className="flex flex-col gap-4">
            <ChoiceControl label="Viewpoint" value={viewpoint} choices={viewpointChoices} onChange={visit} />
            <RangeControl
              label="Time of day"
              value={hour}
              min={FIRST_HOUR}
              max={LAST_HOUR}
              step={0.25}
              formatValue={formatHour}
              onChange={setHour}
            />
            <RangeControl
              label="Tram speed"
              value={tramSpeed}
              min={0}
              max={2.5}
              step={0.05}
              formatValue={value => (value === 0 ? 'Stopped' : `${value.toFixed(2)}×`)}
              onChange={setTramSpeed}
            />
            <RangeControl
              label="Laundry breeze"
              value={breeze}
              min={0}
              max={1}
              step={0.01}
              formatValue={percent}
              onChange={setBreeze}
            />
            <RangeControl
              label="People"
              value={crowd}
              min={0}
              max={1}
              step={0.01}
              formatValue={value => (value === 0 ? 'Nobody' : `${Math.round(value * 100)}%`)}
              onChange={setCrowd}
            />
            <RangeControl
              label="Boats and traffic"
              value={traffic}
              min={0}
              max={1}
              step={0.01}
              formatValue={value => (value === 0 ? 'None' : `${Math.round(value * 100)}%`)}
              onChange={setTraffic}
            />
            <ToggleControl label="Rain" isOn={isRaining} onChange={setIsRaining} />
            <div>
              <ToggleControl label="Music" isOn={isMusicOn} onChange={setIsMusicOn} />
              {musicProblem && (
                <p
                  ref={message => message?.scrollIntoView({ block: 'nearest' })}
                  role="alert"
                  className="scroll-mb-6 text-sm leading-relaxed text-pretty"
                >
                  {musicProblem}
                </p>
              )}
            </div>
          </div>
        }
      >
        <ViewpointRig viewpoint={viewpoint} request={flightRequest} />
        <Atmosphere hour={hour} breeze={breeze} isRaining={isRaining} />
        <GroundShadow />
        <CityBlock />
        <Tram speed={tramSpeed} />
        <StreetLife crowd={crowd} />
        <Festas />
        <Riverside traffic={traffic} />
        <Rain />
      </Stage>
    </div>
  )
}
