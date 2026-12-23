import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import type { Group } from 'three'
import { BODY, LENS_AXIS } from './dimensions'
import { wrapRimAt } from './bodyGeometry'
import { createBodyGeometries, createBodyMaterials, disposeBodyMaterials, HOUSING } from './bodyParts'
import Fastener from './Fastener'
import { easeBodyFinish, finishes } from './finishes'
import type { BodyFinish } from './finishes'
import { releasePressAt } from './shutterCycle'

const FINDER_X = 5.05
const FINDER_Y = 6.86
const RANGEFINDER_X = 2.62

interface BodyShellProps {
  bodyFinish: BodyFinish
  shutterTimeRef: RefObject<number>
}

export default function BodyShell({ bodyFinish, shutterTimeRef }: BodyShellProps) {
  const geometries = useMemo(() => createBodyGeometries(), [])
  const materials = useMemo(() => createBodyMaterials(), [])
  const releaseRef = useRef<Group>(null)

  useEffect(() => () => disposeBodyMaterials(materials), [materials])

  useFrame((_, elapsed) => {
    easeBodyFinish(bodyFinish, 1 - Math.exp(-5 * Math.min(elapsed, 0.1)))
    if (releaseRef.current) releaseRef.current.position.z = releasePressAt(shutterTimeRef.current) * -0.13
  })

  return (
    <group>
      <mesh castShadow receiveShadow geometry={geometries.wrapOutside} material={finishes.leather} />
      <mesh receiveShadow geometry={geometries.wrapInside} material={finishes.shellInside} />
      {([1, -1] as const).map(side => {
        const rim = wrapRimAt(side)
        return (
          <mesh
            key={side}
            position={[rim.x, (BODY.wrapBottom + BODY.wrapTop) / 2, rim.z]}
            rotation-y={rim.angle}
            material={finishes.shellInside}
          >
            <boxGeometry args={[0.14, BODY.wrapTop - BODY.wrapBottom, 0.02]} />
          </mesh>
        )
      })}
      <mesh castShadow receiveShadow geometry={geometries.bottomPlate} material={finishes.body} />
      <mesh receiveShadow geometry={geometries.bottomLiner} material={finishes.shellInside} />
      <mesh geometry={geometries.topSeam} material={finishes.matteBlack} />
      <mesh castShadow receiveShadow geometry={geometries.topDeck} material={finishes.body} />
      <mesh castShadow receiveShadow geometry={geometries.housing} material={finishes.body} />

      <group position={[LENS_AXIS.x, LENS_AXIS.y, 0]}>
        <mesh castShadow receiveShadow geometry={geometries.mountFlange} material={finishes.chrome} />
        <mesh geometry={geometries.throat} material={finishes.matteBlack} />
        <mesh receiveShadow geometry={geometries.baffle} material={finishes.matteBlack} />
        {[0.7, 2.44, 3.84, 5.58].map(angle => (
          <Fastener
            key={angle}
            position={[Math.cos(angle) * 2.32, Math.sin(angle) * 2.32, 1.845]}
            radius={0.1}
            slotAngle={angle}
          />
        ))}
        <mesh position={[0, -1.82, 1.3]} material={finishes.matteBlack}>
          <boxGeometry args={[1.9, 0.34, 0.3]} />
        </mesh>
        {Array.from({ length: 8 }, (_, contact) => (
          <mesh
            key={contact}
            rotation-x={Math.PI / 2}
            position={[(contact - 3.5) * 0.22, -1.78, 1.46]}
            material={finishes.gold}
          >
            <cylinderGeometry args={[0.065, 0.065, 0.06, 20]} />
          </mesh>
        ))}
        <mesh position={[-1.63, 1.63, 1.85]} rotation-x={Math.PI / 2} material={finishes.redPaint}>
          <cylinderGeometry args={[0.1, 0.1, 0.03, 24]} />
        </mesh>
      </group>

      <group position={[-3.3, 4.85, BODY.halfDepth]}>
        <mesh castShadow geometry={geometries.lever} material={finishes.body} position-z={0.1} />
        <mesh castShadow rotation-x={Math.PI / 2} position-z={0.06} material={finishes.chrome}>
          <cylinderGeometry args={[0.36, 0.4, 0.12, 48]} />
        </mesh>
        <Fastener position={[0, 0, 0.3]} radius={0.2} slotAngle={0.8} />
      </group>
      <group position={[4.15, 1.75, BODY.halfDepth]} rotation-x={Math.PI / 2}>
        <mesh castShadow position-y={0.05} material={finishes.chrome}>
          <cylinderGeometry args={[0.4, 0.43, 0.1, 48]} />
        </mesh>
        <mesh castShadow position-y={0.16} material={finishes.body}>
          <cylinderGeometry args={[0.29, 0.31, 0.22, 48]} />
        </mesh>
      </group>

      <group position={[FINDER_X, FINDER_Y, HOUSING.front]}>
        <mesh castShadow geometry={geometries.finderFrame} material={finishes.blackMetal} />
        <mesh position-z={0.008} material={finishes.matteBlack}>
          <planeGeometry args={[1.66, 0.78]} />
        </mesh>
        <mesh position-z={0.05} geometry={geometries.finderPane} material={materials.finderGlass} />
      </group>
      <group position={[RANGEFINDER_X, FINDER_Y, HOUSING.front]}>
        <mesh castShadow geometry={geometries.rangefinderFrame} material={finishes.blackMetal} />
        <mesh position-z={0.008} material={finishes.matteBlack}>
          <circleGeometry args={[0.24, 32]} />
        </mesh>
        <mesh position-z={-0.12} scale-z={0.6} material={materials.rangefinderGlass}>
          <sphereGeometry args={[0.24, 32, 16]} />
        </mesh>
      </group>
      <mesh
        position={[0.35, FINDER_Y - 0.06, HOUSING.front + 0.004]}
        material={bodyFinish === 'silver' ? materials.serial : materials.serialLight}
      >
        <planeGeometry args={[1.6, 0.3]} />
      </mesh>
      <group position={[FINDER_X, FINDER_Y, -HOUSING.front]} rotation-y={Math.PI}>
        <mesh castShadow geometry={geometries.eyepieceFrame} material={finishes.matteBlack} />
        <mesh position-z={0.03} geometry={geometries.eyepiecePane} material={materials.finderGlass} />
      </group>

      <group position={[LENS_AXIS.x, BODY.housingTop, -0.15]}>
        <mesh castShadow receiveShadow geometry={geometries.shoe} material={finishes.satinSteel} />
        <mesh position={[0, 0.075, 0]} material={finishes.matteBlack}>
          <boxGeometry args={[1.5, 0.02, 1.5]} />
        </mesh>
        {[
          [0, 0.05, 0.16],
          [-0.35, -0.42, 0.09],
          [0, -0.42, 0.09],
          [0.35, -0.42, 0.09],
        ].map(([x, z, radius]) => (
          <mesh key={`${x},${z}`} position={[x, 0.09, z]} material={finishes.gold}>
            <cylinderGeometry args={[radius, radius, 0.03, 28]} />
          </mesh>
        ))}
      </group>

      <group position={[-2.75, BODY.deckTop, 0]} rotation-x={-Math.PI / 2}>
        <mesh castShadow geometry={geometries.dialSkirt} material={finishes.body} />
        <mesh castShadow receiveShadow geometry={geometries.speedDial} material={finishes.body} />
        <mesh position-z={0.563} material={materials.speedFace}>
          <circleGeometry args={[0.85, 72]} />
        </mesh>
        <mesh position-z={0.57} rotation-x={Math.PI / 2} material={finishes.chrome}>
          <cylinderGeometry args={[0.2, 0.22, 0.05, 40]} />
        </mesh>
      </group>
      <mesh position={[-2.75, BODY.deckTop + 0.006, 1.2]} material={finishes.redPaint}>
        <boxGeometry args={[0.06, 0.012, 0.26]} />
      </mesh>
      <group position={[-5.72, BODY.deckTop, -0.42]} rotation-x={-Math.PI / 2}>
        <mesh castShadow receiveShadow geometry={geometries.exposureDial} material={finishes.body} />
        <mesh position-z={0.423} material={materials.exposureFace}>
          <circleGeometry args={[0.57, 64]} />
        </mesh>
      </group>
      <group position={[-4.4, BODY.deckTop, 0.62]} rotation-x={-Math.PI / 2}>
        <mesh castShadow geometry={geometries.releaseCollar} material={finishes.body} />
        <mesh castShadow position={[0.12, -0.56, 0.1]} material={finishes.chrome}>
          <boxGeometry args={[0.16, 0.28, 0.1]} />
        </mesh>
        <group ref={releaseRef}>
          <mesh castShadow geometry={geometries.releaseButton} material={finishes.chrome} />
        </group>
      </group>

      {[1, -1].map(side => (
        <group key={side} position={[side * (BODY.halfWidth + 0.04), 5.2, 0.35]}>
          <mesh castShadow rotation-z={Math.PI / 2} material={finishes.chrome}>
            <cylinderGeometry args={[0.24, 0.28, 0.1, 40]} />
          </mesh>
          <mesh castShadow position-x={side * 0.14} rotation-x={Math.PI / 2} material={finishes.chrome}>
            <torusGeometry args={[0.13, 0.05, 16, 40]} />
          </mesh>
          <mesh castShadow position={[side * 0.2, -0.28, 0]} material={finishes.chrome}>
            <torusGeometry args={[0.33, 0.045, 16, 56]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
