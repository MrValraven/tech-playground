import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Group, Mesh, PointLight, SpotLight } from 'three'
import { MathUtils, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from 'three'
import { ambience } from './ambience'
import { finishes } from './finishes'
import GlowSprite from './GlowSprite'
import { streetHeight, trackZ, wirePoint } from './terrain'
import { DESTINATION, HEADLIGHT, TROLLEY_BASE_HEIGHT, createTramGlass, createTramParts, createWheelGeometry } from './tramBody'
import { tramSigns } from './tramSigns'

const TRAM_SCALE = 1.08
const HALF_WHEELBASE = 1.45 * TRAM_SCALE
const RUN_LIMIT = 38.6
const CRUISE_SPEED = 2.1
const BRAKING = 0.75
const PAUSE_SECONDS = 3
const POLE_REACH = 3.5
const WHEEL_RADIUS = 0.36 * TRAM_SCALE
const RAIL_TOP = 0.056
const MARKER_X = 4.08
const BOTH_SIDES = [-1, 1] as const

const frontAxle = new Vector3()
const rearAxle = new Vector3()
const heading = new Vector3()
const trolleyBase = new Vector3()
const contact = new Vector3()
const poleDirection = new Vector3()
const forwardAxis = new Vector3(0, 0, 1)

const headlightLens = {
  leading: new MeshStandardMaterial({ color: '#fffaf0', emissive: '#ffe3b0', emissiveIntensity: 0.4, roughness: 0.15 }),
  trailing: new MeshStandardMaterial({ color: '#fffaf0', emissive: '#ffe3b0', emissiveIntensity: 0, roughness: 0.15 }),
}
const markerLens = {
  leading: new MeshBasicMaterial({ color: '#5a0f0c' }),
  trailing: new MeshBasicMaterial({ color: '#ff2a1a' }),
}

interface Run {
  position: number
  velocity: number
  direction: 1 | -1
  pause: number
}

function setAxle(target: Vector3, x: number) {
  target.set(x, streetHeight(x) + RAIL_TOP, trackZ(x))
}

function advance(run: Run, speed: number, frameTime: number) {
  if (run.pause > 0) {
    run.velocity = 0
    run.pause -= frameTime * Math.min(1, speed * 2)
    if (run.pause <= 0) run.direction = run.direction === 1 ? -1 : 1
    return
  }
  const remaining = Math.max(0, RUN_LIMIT - run.position * run.direction)
  const allowed = Math.min(CRUISE_SPEED * speed, Math.sqrt(2 * BRAKING * remaining) + 0.04)
  run.velocity = MathUtils.damp(run.velocity, allowed, 1.6, frameTime)
  run.velocity = Math.min(run.velocity, allowed)
  run.position += run.velocity * run.direction * frameTime
  if (remaining < 0.02) run.pause = PAUSE_SECONDS
}

interface TramProps {
  speed: number
}

export default function Tram({ speed }: TramProps) {
  const parts = useMemo(() => createTramParts(), [])
  const wheelParts = useMemo(() => createWheelGeometry(), [])
  const glass = useMemo(() => createTramGlass(), [])
  const beamTargets = useMemo(() => {
    const target = new Object3D()
    target.position.set(14, -1.6, 0)
    return target
  }, [])
  const runRef = useRef<Run>({ position: -9.5, velocity: 1.5, direction: 1, pause: 0 })
  const bodyRef = useRef<Group>(null)
  const wheelsRef = useRef<Group>(null)
  const poleRef = useRef<Group>(null)
  const shoeRef = useRef<Mesh>(null)
  const beamRef = useRef<SpotLight>(null)
  const beamMountRef = useRef<Group>(null)
  const cabinLightRef = useRef<PointLight>(null)

  useEffect(
    () => () => {
      parts.forEach(({ geometry }) => geometry.dispose())
      wheelParts.forEach(({ geometry }) => geometry.dispose())
      glass.dispose()
    },
    [parts, wheelParts, glass]
  )

  useFrame((_, elapsed) => {
    const frameTime = Math.min(elapsed, 0.1)
    const run = runRef.current
    advance(run, speed, frameTime)
    const body = bodyRef.current
    if (!body || !poleRef.current) return

    setAxle(frontAxle, run.position + HALF_WHEELBASE * 0.97)
    setAxle(rearAxle, run.position - HALF_WHEELBASE * 0.97)
    heading.copy(frontAxle).sub(rearAxle).normalize()
    body.position.copy(frontAxle).add(rearAxle).multiplyScalar(0.5)
    body.rotation.set(0, Math.atan2(-heading.z, heading.x), Math.asin(heading.y), 'YZX')
    body.updateMatrixWorld()

    const wheelTurn = (run.velocity * run.direction * frameTime) / WHEEL_RADIUS
    wheelsRef.current?.children.forEach(wheels => {
      wheels.rotation.z -= wheelTurn
    })

    trolleyBase.set(0, TROLLEY_BASE_HEIGHT, 0).applyMatrix4(body.matrixWorld)
    wirePoint(trolleyBase.x - POLE_REACH, contact)
    contact.y -= 0.05
    poleDirection.copy(contact).sub(trolleyBase)
    const poleLength = poleDirection.length()
    poleRef.current.position.copy(trolleyBase)
    poleRef.current.quaternion.setFromUnitVectors(forwardAxis, poleDirection.divideScalar(poleLength))
    poleRef.current.scale.set(1, 1, poleLength)
    shoeRef.current?.position.copy(contact)

    const lampShare = MathUtils.smoothstep(ambience.sky.nightShare, 0.15, 0.5)
    headlightLens.leading.emissiveIntensity = 0.5 + lampShare * 7
    if (beamRef.current) beamRef.current.intensity = lampShare * 260
    if (cabinLightRef.current) cabinLightRef.current.intensity = lampShare * 16
    const lights = beamMountRef.current
    if (lights) lights.rotation.y = MathUtils.damp(lights.rotation.y, run.direction === 1 ? 0 : Math.PI, 14, frameTime)
  })

  return (
    <>
      <group ref={bodyRef} scale={TRAM_SCALE}>
        {parts.map(({ finish, geometry }) => (
          <mesh key={finish} castShadow receiveShadow geometry={geometry} material={finishes[finish]} />
        ))}
        <mesh geometry={glass} material={finishes.tramGlass} renderOrder={2} />
        <group ref={wheelsRef} position-y={0.36}>
          {BOTH_SIDES.map(end => (
            <group key={end} position-x={end * 1.45}>
              {wheelParts.map(({ finish, geometry }) => (
                <mesh key={finish} castShadow geometry={geometry} material={finishes[finish]} />
              ))}
            </group>
          ))}
        </group>
        {BOTH_SIDES.map(end => (
          <group key={end} rotation-y={(end * Math.PI) / 2}>
            <mesh position={[0, DESTINATION.y, DESTINATION.x + 0.045]} material={tramSigns.destination}>
              <planeGeometry args={[DESTINATION.width, DESTINATION.height]} />
            </mesh>
            <mesh position={[0.34, 1.22, 4.115]} material={tramSigns.fleetNumber}>
              <planeGeometry args={[0.36, 0.18]} />
            </mesh>
          </group>
        ))}
        {BOTH_SIDES.map(side => (
          <group key={side} rotation-y={side === 1 ? 0 : Math.PI}>
            <mesh position={[0, 2.53, 1.172]} material={tramSigns.sideRoute}>
              <planeGeometry args={[2.05, 0.3]} />
            </mesh>
            <mesh position={[0, 1.02, 1.17]} material={tramSigns.operatorName}>
              <planeGeometry args={[1.95, 0.38]} />
            </mesh>
            <mesh position={[-2.25, 1.02, 1.17]} material={tramSigns.fleetNumber}>
              <planeGeometry args={[0.62, 0.31]} />
            </mesh>
          </group>
        ))}
        <group ref={beamMountRef}>
          {(['leading', 'trailing'] as const).map(role => {
            const facing = role === 'leading' ? 1 : -1
            return (
              <group key={role} rotation-y={(facing * Math.PI) / 2}>
                <mesh position={[0, HEADLIGHT.y, HEADLIGHT.x + 0.015]} scale-z={0.35} material={headlightLens[role]}>
                  <sphereGeometry args={[0.185, 28, 18]} />
                </mesh>
                {BOTH_SIDES.map(side => (
                  <mesh key={side} position={[side * 0.57, 0.86, MARKER_X]} scale-z={0.5} material={markerLens[role]}>
                    <sphereGeometry args={[0.055, 16, 12]} />
                  </mesh>
                ))}
              </group>
            )
          })}
          <spotLight
            ref={beamRef}
            position={[HEADLIGHT.x + 0.3, HEADLIGHT.y, 0]}
            target={beamTargets}
            angle={0.42}
            penumbra={0.9}
            distance={24}
            decay={1.7}
            intensity={0}
            color="#ffdfa6"
          />
          <primitive object={beamTargets} />
          <GlowSprite position={[HEADLIGHT.x + 0.35, HEADLIGHT.y, 0]} size={2.6} />
        </group>
        <pointLight ref={cabinLightRef} position={[0, 2.2, 0]} color="#ffc37a" distance={8} decay={2} intensity={0} />
      </group>
      <group ref={poleRef}>
        <mesh castShadow rotation-x={Math.PI / 2} position-z={0.5} material={finishes.tramIron}>
          <cylinderGeometry args={[0.022, 0.04, 1, 10]} />
        </mesh>
      </group>
      <mesh ref={shoeRef} material={finishes.brass}>
        <sphereGeometry args={[0.07, 14, 10]} />
      </mesh>
    </>
  )
}
