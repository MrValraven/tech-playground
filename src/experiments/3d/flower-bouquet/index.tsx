import { Canvas } from '@react-three/fiber'
import { use, useState } from 'react'
import { SceneReadyContext } from '../../../components/page/sceneReadyContext'
import ActionButton from '../../../components/stage/ActionButton'
import RangeControl from '../../../components/stage/RangeControl'
import StageFrame from '../../../components/stage/StageFrame'
import ToggleControl from '../../../components/stage/ToggleControl'
import './cardFont.css'
import { CARD_MESSAGE } from './message'
import { BouquetScene } from './scene/BouquetScene'
import { findGraphicsProblem, LOST_GRAPHICS_MESSAGE } from './scene/graphicsSupport'

const GENTLE_BREEZE = 0.25

export default function FlowerBouquet() {
  const markSceneReady = use(SceneReadyContext)
  const [graphicsProblem, setGraphicsProblem] = useState(findGraphicsProblem)
  const [prefersStillness] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [breeze, setBreeze] = useState(prefersStillness ? GENTLE_BREEZE : 1)
  const [isSwaying, setIsSwaying] = useState(!prefersStillness)
  const [isCardOut, setIsCardOut] = useState(false)
  const [bloomRequest, setBloomRequest] = useState(0)

  return (
    <StageFrame
      title="Bouquet"
      description="Tulips, roses, peonies, ranunculus and anemones wrapped in paper. Drag to turn it, touch a flower to make it bloom again, or touch the card to read it."
      background="#dcc5bb"
      ink="#3f2c26"
      accent="#8f3f4c"
      graphicsProblem={graphicsProblem}
      controls={
        <div className="flex flex-col gap-4">
          <RangeControl
            label="Breeze"
            value={breeze}
            min={0}
            max={1}
            step={0.05}
            formatValue={value => (value === 0 ? 'Still' : `${Math.round(value * 100)}%`)}
            onChange={setBreeze}
          />
          <ToggleControl label="Sway gently" isOn={isSwaying} onChange={setIsSwaying} />
          <ActionButton onClick={() => setIsCardOut(!isCardOut)}>
            {isCardOut ? 'Put the card back' : 'Read the card'}
          </ActionButton>
          <ActionButton onClick={() => setBloomRequest(bloomRequest + 1)}>Bloom again</ActionButton>
        </div>
      }
    >
      <Canvas
        flat
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }}
        camera={{ fov: 24, near: 1, far: 40 }}
        className="cursor-grab touch-none active:cursor-grabbing"
        aria-label={`Bouquet, interactive 3D view. The card reads: ${CARD_MESSAGE.greeting}. ${CARD_MESSAGE.words}`}
        role="img"
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', () => setGraphicsProblem(LOST_GRAPHICS_MESSAGE))
        }}
      >
        <BouquetScene
          breeze={breeze}
          isSwaying={isSwaying}
          isCardOut={isCardOut}
          bloomRequest={bloomRequest}
          onReady={markSceneReady}
          onCardMoved={setIsCardOut}
        />
      </Canvas>
    </StageFrame>
  )
}
