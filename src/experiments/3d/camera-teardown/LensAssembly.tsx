import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils } from 'three'
import type { Group, Material } from 'three'
import { apertureRingAngleAt } from './dimensions'
import ExplodingLayer from './ExplodingLayer'
import type { LayerLabel } from './ExplodingLayer'
import Fastener from './Fastener'
import { finishes } from './finishes'
import Iris from './Iris'
import { TRAVEL } from './layout'
import { apertureRingStartAngle, createLensGeometries, createLensMaterials, disposeLensMaterials, STRIPS } from './lensParts'

interface EngravedStripProps {
  strip: { radius: number; width: number; center: number }
  material: Material
}

function EngravedStrip({ strip, material }: EngravedStripProps) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-z={strip.center} material={material}>
      <cylinderGeometry args={[strip.radius, strip.radius, strip.width, 144, 1, true]} />
    </mesh>
  )
}

interface LensAssemblyProps {
  explosion: number
  apertureStop: number
  hasLabels: boolean
}

export default function LensAssembly({ explosion, apertureStop, hasLabels }: LensAssemblyProps) {
  const geometries = useMemo(() => createLensGeometries(), [])
  const materials = useMemo(() => createLensMaterials(), [])
  const apertureRingRef = useRef<Group>(null)
  const named = (text: string, x: number, y: number, z: number): LayerLabel | undefined =>
    hasLabels ? { text, at: [x, y, z] } : undefined

  useEffect(() => () => disposeLensMaterials(materials), [materials])

  useFrame((_, elapsed) => {
    if (!apertureRingRef.current) return
    const { rotation } = apertureRingRef.current
    rotation.z = MathUtils.damp(rotation.z, apertureRingAngleAt(apertureStop), 6, Math.min(elapsed, 0.1))
  })

  return (
    <>
      <ExplodingLayer travel={TRAVEL.frontBarrel} explosion={explosion} label={named('Filter ring', 0, -2.74, 5.4)}>
        <mesh castShadow receiveShadow geometry={geometries.frontBarrel} material={finishes.blackMetal} />
        <mesh position-z={5.104} material={materials.bezel}>
          <ringGeometry args={[2.03, 2.45, 96]} />
        </mesh>
      </ExplodingLayer>

      <ExplodingLayer travel={TRAVEL.frontElement} explosion={explosion} label={named('Front element', 0, -2.3, 4.6)}>
        <mesh castShadow geometry={geometries.frontHolder} material={finishes.brass} />
        <mesh geometry={geometries.frontGlass} material={materials.violetGlass} renderOrder={6} />
      </ExplodingLayer>

      <ExplodingLayer travel={TRAVEL.middleGroup} explosion={explosion} label={named('Second glass group', 0, -2.3, 3.8)}>
        <mesh castShadow geometry={geometries.middleHolder} material={finishes.blackMetal} />
        <mesh geometry={geometries.middleGlassFront} material={materials.greenGlass} renderOrder={5} />
        <mesh geometry={geometries.middleGlassBack} material={materials.amberGlass} renderOrder={4} />
      </ExplodingLayer>

      <ExplodingLayer travel={TRAVEL.focusRing} explosion={explosion} label={named('Focus ring', 0, -2.9, 3.8)}>
        <mesh castShadow receiveShadow geometry={geometries.focusSleeve} material={finishes.blackMetal} />
        <mesh castShadow geometry={geometries.focusRearKnurl} material={finishes.knurledBlack} />
        <mesh castShadow geometry={geometries.focusFrontKnurl} material={finishes.knurledSteel} />
        <EngravedStrip strip={STRIPS.focus} material={materials.focusStrip} />
      </ExplodingLayer>

      <ExplodingLayer travel={TRAVEL.iris} explosion={explosion} label={named('Iris, 10 blades', 0, 2.4, 3.1)}>
        <group position-z={2.9}>
          <Iris apertureStop={apertureStop} />
        </group>
      </ExplodingLayer>

      <ExplodingLayer travel={TRAVEL.apertureRing} explosion={explosion} label={named('Aperture ring', 0, 2.8, 2.6)}>
        <group ref={apertureRingRef} rotation-z={apertureRingStartAngle}>
          <mesh castShadow receiveShadow geometry={geometries.apertureSleeve} material={finishes.blackMetal} />
          <mesh castShadow geometry={geometries.apertureKnurl} material={finishes.knurledBlack} />
          <EngravedStrip strip={STRIPS.aperture} material={materials.apertureStrip} />
        </group>
      </ExplodingLayer>

      <ExplodingLayer travel={TRAVEL.rearGroup} explosion={explosion} label={named('Rear glass group', 0, 1.8, 2.2)}>
        <mesh castShadow geometry={geometries.rearHolder} material={finishes.brass} />
        <mesh geometry={geometries.rearGlassFront} material={materials.blueGlass} renderOrder={3} />
        <mesh geometry={geometries.rearGlassBack} material={materials.violetGlass} renderOrder={2} />
      </ExplodingLayer>

      <ExplodingLayer travel={TRAVEL.mount} explosion={explosion} label={named('Bayonet mount', 0, 2.6, 2.1)}>
        <mesh castShadow receiveShadow geometry={geometries.mountPlate} material={finishes.chrome} />
        <mesh castShadow geometry={geometries.mountSleeve} material={finishes.satinSteel} />
        <EngravedStrip strip={STRIPS.index} material={materials.indexStrip} />
        {[0.5, 2.6, 4.7].map(angle => (
          <mesh key={angle} castShadow rotation-z={angle} position-z={1.5} material={finishes.chrome}>
            <torusGeometry args={[2.08, 0.075, 12, 40, 1.1]} />
          </mesh>
        ))}
        {[0.4, 1.66, 2.92, 4.18, 5.44].map(angle => (
          <Fastener
            key={angle}
            position={[Math.cos(angle) * 2.24, Math.sin(angle) * 2.24, 2.27]}
            radius={0.1}
            slotAngle={angle}
          />
        ))}
      </ExplodingLayer>
    </>
  )
}
