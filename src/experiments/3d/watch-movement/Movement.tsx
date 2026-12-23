import { ContactShadows } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { MathUtils, Vector2 } from 'three'
import type { Group } from 'three'
import Callout from '../../../components/stage/Callout'
import {
  BRIDGE_FEET,
  BRIDGE_THICKNESS,
  COCK_THICKNESS,
  PLATE_RADIUS,
  PLATE_THICKNESS,
  createBalanceCockGeometry,
  createBarrelBridgeGeometry,
  createPalletForkGeometry,
  createPlateGeometry,
  createTrainBridgeGeometry,
} from './bridges'
import ExplodingLayer from './ExplodingLayer'
import { finishes } from './finishes'
import { createEscapeWheelGeometry, createGearGeometry, pitchRadius } from './gearGeometry'
import { coilHairspring, createHairspringGeometry } from './hairspring'
import { Arbor, Jewel, Pillar, Screw } from './Hardware'
import {
  BEATS_PER_SECOND,
  ESCAPE_RADIUS,
  ESCAPE_TEETH,
  LEVER_DIRECTION,
  LEVER_LENGTH,
  PIVOTS,
  ROLLER_PIN_RADIUS,
  TRAIN,
  movementPoseAt,
} from './gearTrain'

const FULL_SPREAD = 2.7
const EXPLODED_SCALE = 0.68
const EXPLODED_DROP = -7
const BRIDGE_HEIGHT = 4
const COCK_HEIGHT = 5.55
const RATCHET_TEETH = 48
const TIMING_SCREW_COUNT = 14
const BALANCE_RIM_RADIUS = 4.05

const LIFTS = {
  plate: 0,
  barrel: 1,
  fourth: 2,
  third: 3,
  escape: 3,
  pallet: 4,
  center: 5,
  bridges: 6.4,
  ratchet: 7.2,
  balance: 7.6,
  cock: 9.2,
}

function createMovementGeometries() {
  return {
    plate: createPlateGeometry(),
    trainBridge: createTrainBridgeGeometry(),
    barrelBridge: createBarrelBridgeGeometry(),
    balanceCock: createBalanceCockGeometry(),
    palletFork: createPalletForkGeometry(LEVER_LENGTH, ESCAPE_RADIUS),
    hairspring: createHairspringGeometry(),
    barrelTeeth: createGearGeometry({
      teeth: TRAIN.barrelToCenter.wheelTeeth,
      toothModule: TRAIN.barrelToCenter.toothModule,
      thickness: 0.4,
    }),
    centerPinion: createGearGeometry({
      teeth: TRAIN.barrelToCenter.pinionTeeth,
      toothModule: TRAIN.barrelToCenter.toothModule,
      thickness: 0.9,
    }),
    centerWheel: createGearGeometry({
      teeth: TRAIN.centerToThird.wheelTeeth,
      toothModule: TRAIN.centerToThird.toothModule,
      thickness: 0.24,
      spokes: 5,
      hubRadius: 1.15,
    }),
    thirdPinion: createGearGeometry({
      teeth: TRAIN.centerToThird.pinionTeeth,
      toothModule: TRAIN.centerToThird.toothModule,
      thickness: 0.7,
    }),
    thirdWheel: createGearGeometry({
      teeth: TRAIN.thirdToFourth.wheelTeeth,
      toothModule: TRAIN.thirdToFourth.toothModule,
      thickness: 0.2,
      spokes: 5,
      hubRadius: 0.8,
    }),
    fourthPinion: createGearGeometry({
      teeth: TRAIN.thirdToFourth.pinionTeeth,
      toothModule: TRAIN.thirdToFourth.toothModule,
      thickness: 0.7,
    }),
    fourthWheel: createGearGeometry({
      teeth: TRAIN.fourthToEscape.wheelTeeth,
      toothModule: TRAIN.fourthToEscape.toothModule,
      thickness: 0.2,
      spokes: 5,
      hubRadius: 0.75,
    }),
    escapePinion: createGearGeometry({
      teeth: TRAIN.fourthToEscape.pinionTeeth,
      toothModule: TRAIN.fourthToEscape.toothModule,
      thickness: 0.6,
    }),
    escapeWheel: createEscapeWheelGeometry(ESCAPE_TEETH, ESCAPE_RADIUS, 0.18),
    ratchetWheel: createGearGeometry({ teeth: RATCHET_TEETH, toothModule: 0.12, thickness: 0.28 }),
    crown: createGearGeometry({ teeth: 32, toothModule: 0.11, thickness: 1.5 }),
  }
}

interface MovementProps {
  explosion: number
  speed: number
  hasBridges: boolean
  hasLabels: boolean
}

export default function Movement({ explosion, speed, hasBridges, hasLabels }: MovementProps) {
  const geometries = useMemo(() => createMovementGeometries(), [])
  const beatsRef = useRef(0.5)
  const assemblyRef = useRef<Group>(null)
  const barrelRef = useRef<Group>(null)
  const centerRef = useRef<Group>(null)
  const thirdRef = useRef<Group>(null)
  const fourthRef = useRef<Group>(null)
  const escapeRef = useRef<Group>(null)
  const palletRef = useRef<Group>(null)
  const balanceRef = useRef<Group>(null)
  const spread = explosion * FULL_SPREAD
  const { stoneX, stoneY } = geometries.palletFork

  useFrame((_, elapsed) => {
    const frameTime = Math.min(elapsed, 0.1)
    beatsRef.current += frameTime * BEATS_PER_SECOND * speed
    const pose = movementPoseAt(beatsRef.current)
    const turn = (ref: RefObject<Group | null>, angle: number) => {
      if (ref.current) ref.current.rotation.z = angle
    }
    turn(barrelRef, pose.barrel)
    turn(centerRef, pose.center)
    turn(thirdRef, pose.third)
    turn(fourthRef, pose.fourth)
    turn(escapeRef, pose.escape)
    turn(palletRef, LEVER_DIRECTION + pose.pallet)
    turn(balanceRef, LEVER_DIRECTION + pose.balance)
    coilHairspring(geometries.hairspring, LEVER_DIRECTION + pose.balance)
    if (assemblyRef.current) {
      const targetScale = MathUtils.lerp(1, EXPLODED_SCALE, explosion)
      const { position, scale } = assemblyRef.current
      scale.setScalar(MathUtils.damp(scale.x, targetScale, 7, frameTime))
      position.y = MathUtils.damp(position.y, explosion * EXPLODED_DROP, 7, frameTime)
    }
  })

  return (
    <group ref={assemblyRef}>
      <ContactShadows position={[0, -0.05, 0]} scale={44} blur={2.2} opacity={0.6} far={8} frames={1} />
      <group rotation-x={-Math.PI / 2}>
      <ExplodingLayer lift={LIFTS.plate} spread={spread}>
        <mesh
          castShadow
          receiveShadow
          geometry={geometries.plate}
          material={[finishes.plate, finishes.bridgeEdge]}
        />
        {[PIVOTS.third, PIVOTS.fourth, PIVOTS.escape, PIVOTS.balance, PIVOTS.pallet].map(pivot => (
          <Jewel key={`${pivot.x},${pivot.y}`} at={pivot} height={PLATE_THICKNESS} radius={0.38} />
        ))}
        <group position={[-PLATE_RADIUS, 0, PLATE_THICKNESS / 2]} rotation-y={Math.PI / 2}>
          <mesh castShadow geometry={geometries.crown} position-z={-1.5} material={finishes.gold} />
          <Arbor from={-0.9} to={0.4} radius={0.3} />
        </group>
        {hasLabels && <Callout position={[PLATE_RADIUS, 0, 0.5]} text="Main plate" />}
      </ExplodingLayer>

      <ExplodingLayer lift={LIFTS.barrel} spread={spread}>
        <group position={[PIVOTS.barrel.x, PIVOTS.barrel.y, 0]}>
          <group ref={barrelRef}>
            <mesh castShadow receiveShadow geometry={geometries.barrelTeeth} position-z={1.7} material={finishes.brass} />
            <mesh castShadow receiveShadow rotation-x={Math.PI / 2} position-z={2.35} material={finishes.brass}>
              <cylinderGeometry args={[5.2, 5.35, 1.1, 96]} />
            </mesh>
            <mesh rotation-x={Math.PI / 2} position-z={2.92} material={finishes.gold}>
              <cylinderGeometry args={[4.6, 4.75, 0.08, 96]} />
            </mesh>
            <Arbor from={1} to={BRIDGE_HEIGHT} radius={0.7} />
          </group>
          {hasLabels && <Callout position={[5.6, 0, 2.2]} text="Mainspring barrel, 84 teeth" />}
        </group>
      </ExplodingLayer>

      <ExplodingLayer lift={LIFTS.fourth} spread={spread}>
        <group position={[PIVOTS.fourth.x, PIVOTS.fourth.y, 0]}>
          <group ref={fourthRef}>
            <mesh castShadow receiveShadow geometry={geometries.fourthWheel} position-z={1.65} material={finishes.brass} />
            <mesh castShadow geometry={geometries.fourthPinion} position-z={2.45} material={finishes.steel} />
            <Arbor from={1} to={BRIDGE_HEIGHT} />
          </group>
          {hasLabels && <Callout position={[3.3, 0, 1.65]} text="Fourth wheel, 1 turn a minute" />}
        </group>
      </ExplodingLayer>

      <ExplodingLayer lift={LIFTS.escape} spread={spread}>
        <group position={[PIVOTS.escape.x, PIVOTS.escape.y, 0]}>
          <group ref={escapeRef}>
            <mesh castShadow receiveShadow geometry={geometries.escapeWheel} position-z={2.55} material={finishes.steel} />
            <mesh castShadow geometry={geometries.escapePinion} position-z={1.7} material={finishes.steel} />
            <Arbor from={1} to={BRIDGE_HEIGHT} />
          </group>
          {hasLabels && <Callout position={[2.3, 0, 2.55]} text="Escape wheel, 15 teeth" />}
        </group>
      </ExplodingLayer>

      <ExplodingLayer lift={LIFTS.third} spread={spread}>
        <group position={[PIVOTS.third.x, PIVOTS.third.y, 0]}>
          <group ref={thirdRef}>
            <mesh castShadow receiveShadow geometry={geometries.thirdWheel} position-z={2.5} material={finishes.brass} />
            <mesh castShadow geometry={geometries.thirdPinion} position-z={3.45} material={finishes.steel} />
            <Arbor from={1} to={BRIDGE_HEIGHT} />
          </group>
          {hasLabels && <Callout position={[3.7, 0, 2.5]} text="Third wheel, 75 teeth" />}
        </group>
      </ExplodingLayer>

      <ExplodingLayer lift={LIFTS.pallet} spread={spread}>
        <group position={[PIVOTS.pallet.x, PIVOTS.pallet.y, 0]}>
          <group ref={palletRef}>
            <mesh castShadow geometry={geometries.palletFork.geometry} position-z={2.44} material={finishes.steel} />
            {[1, -1].map(side => (
              <mesh
                key={side}
                castShadow
                position={[stoneX * 0.72, side * stoneY, 2.55]}
                rotation-z={side * -0.3}
                material={finishes.ruby}
              >
                <boxGeometry args={[0.62, 0.2, 0.26]} />
              </mesh>
            ))}
            <Arbor from={1} to={3.1} />
          </group>
          {hasLabels && <Callout position={[1.2, 0, 2.6]} text="Pallet fork" />}
        </group>
      </ExplodingLayer>

      <ExplodingLayer lift={LIFTS.center} spread={spread}>
        <group ref={centerRef}>
          <mesh castShadow receiveShadow geometry={geometries.centerWheel} position-z={3.4} material={finishes.gold} />
          <mesh castShadow geometry={geometries.centerPinion} position-z={1.75} material={finishes.steel} />
          <Arbor from={1} to={BRIDGE_HEIGHT} radius={0.3} />
        </group>
        {hasLabels && (
          <Callout position={[pitchRadius(80, 0.11), 0, 3.4]} text="Centre wheel, 1 turn an hour" />
        )}
      </ExplodingLayer>

      {hasBridges && (
        <>
          <ExplodingLayer lift={LIFTS.bridges} spread={spread}>
            {[geometries.trainBridge, geometries.barrelBridge].map(geometry => (
              <mesh
                key={geometry.uuid}
                castShadow
                receiveShadow
                geometry={geometry}
                position-z={BRIDGE_HEIGHT}
                material={[finishes.bridge, finishes.bridgeEdge]}
              />
            ))}
            {[...BRIDGE_FEET.train, ...BRIDGE_FEET.barrel].map((foot, index) => (
              <group key={`${foot.x},${foot.y}`}>
                <Pillar at={foot} from={PLATE_THICKNESS} to={BRIDGE_HEIGHT + 0.05} />
                <Screw at={foot} height={BRIDGE_HEIGHT + BRIDGE_THICKNESS} slotAngle={index * 1.3} />
              </group>
            ))}
            {[PIVOTS.center, PIVOTS.third, PIVOTS.fourth, PIVOTS.escape].map((pivot, index) => (
              <Jewel
                key={`${pivot.x},${pivot.y}`}
                at={pivot}
                height={BRIDGE_HEIGHT + BRIDGE_THICKNESS}
                radius={index === 0 ? 0.52 : 0.4}
              />
            ))}
            {hasLabels && <Callout position={[12.2, 1.4, BRIDGE_HEIGHT]} text="Train bridge" />}
          </ExplodingLayer>
          <ExplodingLayer lift={LIFTS.ratchet} spread={spread}>
            <mesh
              castShadow
              receiveShadow
              geometry={geometries.ratchetWheel}
              position={[PIVOTS.barrel.x, PIVOTS.barrel.y, BRIDGE_HEIGHT + BRIDGE_THICKNESS + 0.18]}
              material={finishes.steel}
            />
            <Screw at={PIVOTS.barrel} height={BRIDGE_HEIGHT + BRIDGE_THICKNESS + 0.32} radius={1.05} />
            {hasLabels && (
              <Callout position={[PIVOTS.barrel.x + 3, PIVOTS.barrel.y, 4.8]} text="Ratchet wheel" />
            )}
          </ExplodingLayer>
        </>
      )}

      <ExplodingLayer lift={LIFTS.balance} spread={spread}>
        <group position={[PIVOTS.balance.x, PIVOTS.balance.y, 0]}>
          <group ref={balanceRef}>
            <mesh castShadow receiveShadow position-z={4.35} material={finishes.gold} scale-z={1.5}>
              <torusGeometry args={[BALANCE_RIM_RADIUS, 0.2, 24, 128]} />
            </mesh>
            {[0, 1, 2].map(arm => (
              <mesh
                key={arm}
                castShadow
                position={[
                  (Math.cos((arm * Math.PI * 2) / 3) * BALANCE_RIM_RADIUS) / 2,
                  (Math.sin((arm * Math.PI * 2) / 3) * BALANCE_RIM_RADIUS) / 2,
                  4.3,
                ]}
                rotation-z={(arm * Math.PI * 2) / 3}
                material={finishes.gold}
              >
                <boxGeometry args={[BALANCE_RIM_RADIUS, 0.34, 0.16]} />
              </mesh>
            ))}
            {Array.from({ length: TIMING_SCREW_COUNT }, (_, index) => {
              const angle = ((index + 0.5) / TIMING_SCREW_COUNT) * Math.PI * 2
              const radius = BALANCE_RIM_RADIUS + 0.3
              return (
                <mesh
                  key={index}
                  castShadow
                  position={[Math.cos(angle) * radius, Math.sin(angle) * radius, 4.35]}
                  rotation-z={angle - Math.PI / 2}
                  material={finishes.brass}
                >
                  <cylinderGeometry args={[0.17, 0.15, 0.3, 20]} />
                </mesh>
              )
            })}
            <mesh castShadow rotation-x={Math.PI / 2} position-z={3.05} material={finishes.steel}>
              <cylinderGeometry args={[1, 1, 0.16, 48]} />
            </mesh>
            <mesh castShadow rotation-x={Math.PI / 2} position={[-ROLLER_PIN_RADIUS, 0, 2.74]} material={finishes.ruby}>
              <cylinderGeometry args={[0.13, 0.13, 0.5, 20]} />
            </mesh>
            <Arbor from={1} to={COCK_HEIGHT} radius={0.17} />
            <mesh rotation-x={Math.PI / 2} position-z={4.85} material={finishes.steel}>
              <cylinderGeometry args={[0.42, 0.42, 0.7, 32]} />
            </mesh>
          </group>
          <mesh castShadow geometry={geometries.hairspring} position-z={4.95} material={finishes.bluedSteel} />
          {hasLabels && <Callout position={[4.5, 0, 4.4]} text="Balance wheel and hairspring" />}
        </group>
      </ExplodingLayer>

      {hasBridges && (
        <ExplodingLayer lift={LIFTS.cock} spread={spread}>
          <mesh
            castShadow
            receiveShadow
            geometry={geometries.balanceCock}
            position-z={COCK_HEIGHT}
            material={[finishes.bridge, finishes.bridgeEdge]}
          />
          {BRIDGE_FEET.cock.map(foot => (
            <group key={`${foot.x},${foot.y}`}>
              <Pillar at={foot} from={PLATE_THICKNESS} to={COCK_HEIGHT + 0.05} />
              <Screw at={new Vector2(foot.x, foot.y)} height={COCK_HEIGHT + COCK_THICKNESS} radius={0.7} />
            </group>
          ))}
          <Jewel at={PIVOTS.balance} height={COCK_HEIGHT + COCK_THICKNESS} radius={0.55} />
          {hasLabels && <Callout position={[0.8, PIVOTS.balance.y, COCK_HEIGHT + 0.3]} text="Balance cock" />}
        </ExplodingLayer>
      )}
      </group>
    </group>
  )
}
