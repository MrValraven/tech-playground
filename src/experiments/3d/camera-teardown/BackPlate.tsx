import { useEffect, useMemo } from 'react'
import {
  createBackPlanShape,
  createCenteredHole,
  createCenteredShape,
  createPlateGeometry,
  createSlabGeometry,
} from './bodyGeometry'
import { createColorTexture } from './canvasTexture'
import { BODY } from './dimensions'
import { paintRearScreen } from './engravings'
import Fastener from './Fastener'
import { createCoatedGlass, createScreenMaterial, finishes } from './finishes'
import { createKnurledRingGeometry } from './turnedGeometry'

const MIDDLE = (BODY.wrapBottom + BODY.wrapTop) / 2
const INNER_FACE = BODY.splitDepth
const OUTER_FACE = -BODY.halfDepth

function createBackGeometries() {
  const innerFrame = createCenteredShape(11.9, 4.75, 0.4)
  innerFrame.holes.push(createCenteredHole(8.1, 4.05, 0.25, 0.9, 0), createCenteredHole(2.2, 4.05, 0.25, -4.55, 0))
  const bezel = createCenteredShape(7.7, 4.75, 0.28)
  return {
    plate: createPlateGeometry(createBackPlanShape(0.01), BODY.wrapBottom + 0.02, BODY.wrapTop - 0.06, 0.03),
    innerFrame: createSlabGeometry(innerFrame, 0, 0.1, 0.035),
    shield: createSlabGeometry(createCenteredShape(7.7, 3.7, 0.2), 0, 0.06, 0.02, 1),
    rib: createSlabGeometry(createCenteredShape(6.6, 0.24, 0.11), 0.05, 0.1, 0.022),
    bezel: createSlabGeometry(bezel, 0, 0.1, 0.035),
    thumbPad: createSlabGeometry(createCenteredShape(1.9, 1.5, 0.3), 0, 0.12, 0.05),
    wheel: createKnurledRingGeometry({ innerRadius: 0.32, outerRadius: 0.72, toothDepth: 0.04, teeth: 56, back: 0, front: 0.13, chamfer: 0.035 }),
  }
}

interface BackPlateProps {
  apertureStop: number
}

export default function BackPlate({ apertureStop }: BackPlateProps) {
  const geometries = useMemo(() => createBackGeometries(), [])
  const glass = useMemo(() => createCoatedGlass('#5f8dff', '#05070c', 0.03), [])
  const screenMaterial = useMemo(
    () =>
      createScreenMaterial(
        createColorTexture(1200, 760, (context, width, height) => paintRearScreen(context, width, height, apertureStop))
      ),
    [apertureStop]
  )

  useEffect(
    () => () => {
      screenMaterial.map?.dispose()
      screenMaterial.dispose()
    },
    [screenMaterial]
  )
  useEffect(() => () => glass.dispose(), [glass])

  return (
    <group>
      <mesh castShadow receiveShadow geometry={geometries.plate} material={finishes.body} />
      <group position={[0, MIDDLE, INNER_FACE]}>
        <mesh castShadow receiveShadow geometry={geometries.innerFrame} material={finishes.darkSteel} />
        <mesh receiveShadow position={[0.9, 0, 0]} geometry={geometries.shield} material={finishes.satinSteel} />
        {[-1.2, -0.6, 0, 0.6, 1.2].map(y => (
          <mesh key={y} position={[0.9, y, 0]} geometry={geometries.rib} material={finishes.satinSteel} />
        ))}
        <mesh position={[-4.55, -0.9, 0.02]} material={finishes.ribbon}>
          <boxGeometry args={[1.3, 2.2, 0.02]} />
        </mesh>
        <mesh castShadow position={[-4.55, 0.55, 0.06]} material={finishes.chipBlack}>
          <boxGeometry args={[1.6, 0.4, 0.12]} />
        </mesh>
        {[-5.75, -3.3, 5.05 + 0.3].flatMap(x =>
          [-2.1, 2.1].map(y => <Fastener key={`${x},${y}`} position={[x, y, 0.12]} radius={0.13} slotAngle={x * y} />)
        )}
      </group>
      <group position={[0, MIDDLE, OUTER_FACE]} rotation-y={Math.PI}>
        <group position={[-1.15, 0, 0]}>
          <mesh castShadow geometry={geometries.bezel} material={finishes.blackMetal} />
          <mesh position-z={0.104} material={screenMaterial}>
            <planeGeometry args={[6.95, 4.4]} />
          </mesh>
          <mesh position-z={0.112} material={glass}>
            <planeGeometry args={[7.4, 4.6]} />
          </mesh>
        </group>
        <mesh castShadow position={[4.15, 1.5, 0]} geometry={geometries.thumbPad} material={finishes.leather} />
        <group position={[4.15, -0.25, 0]}>
          <mesh castShadow geometry={geometries.wheel} material={finishes.blackMetal} />
          <mesh castShadow rotation-x={Math.PI / 2} position-z={0.05} material={finishes.chrome}>
            <cylinderGeometry args={[0.26, 0.28, 0.14, 40]} />
          </mesh>
        </group>
        {[-0.55, 0.55].map(offset => (
          <mesh
            key={offset}
            castShadow
            rotation-x={Math.PI / 2}
            position={[4.15 + offset, -1.7, 0.05]}
            material={finishes.blackMetal}
          >
            <cylinderGeometry args={[0.26, 0.28, 0.12, 40]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
