import { useLayoutEffect, useMemo, useRef } from 'react'
import { CatmullRomCurve3, Matrix4, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import type { BufferGeometry, InstancedMesh, Material } from 'three'
import {
  GUARD_WIRE_CENTER,
  RAIL_WIRE_CENTERS,
  TIE_PATH,
  channelSolidProfile,
  railFrames,
  rampFrames,
} from './course'
import { RAIL_WIRE_RADIUS } from './dimensions'
import { finishes } from './finishes'
import { Joints, Rods } from './Rods'
import { createSupportPlan, hoopFrames } from './supports'
import type { Joint } from './supports'
import { circleProfile, createSweptGeometry, placeOnFrame } from './sweep'
import type { TrackFrame } from './sweep'
import { useDisposable } from './useDisposable'

const GUARD_WIRE_RADIUS = 0.034
const TIE_RADIUS = 0.026
const TIE_SPACING = 0.46
const OPEN_START_LENGTH = 2.75
const HOOP_RADIUS = 0.4
const HOOP_OPENING = 0.52

const guardedFrames = railFrames.filter(({ distance }) => distance >= OPEN_START_LENGTH)
const tieFrames = guardedFrames.filter((frame, index) => {
  const previous = guardedFrames[index - 1]
  return previous && Math.floor(frame.distance / TIE_SPACING) !== Math.floor(previous.distance / TIE_SPACING)
})

function createTrackGeometries() {
  const [leftWire, rightWire] = RAIL_WIRE_CENTERS.map(center =>
    createSweptGeometry(railFrames, circleProfile(center, RAIL_WIRE_RADIUS, 14))
  )
  const tieCurve = new CatmullRomCurve3(TIE_PATH.map(([side, up]) => new Vector3(side, up, 0)))
  const hoop = new TorusGeometry(HOOP_RADIUS, 0.034, 12, 40, Math.PI * 2 - HOOP_OPENING * 2)
  hoop.rotateZ(HOOP_OPENING - Math.PI / 2)
  const [firstRamp, secondRamp, thirdRamp] = rampFrames.map(frames =>
    createSweptGeometry(frames, channelSolidProfile)
  )
  return {
    leftWire,
    rightWire,
    guardWire: createSweptGeometry(guardedFrames, circleProfile(GUARD_WIRE_CENTER, GUARD_WIRE_RADIUS, 10)),
    tie: new TubeGeometry(tieCurve, 24, TIE_RADIUS, 8),
    hoop,
    firstRamp,
    secondRamp,
    thirdRamp,
  }
}

function createWireEnds(): Joint[] {
  return [
    ...[railFrames[0], railFrames[railFrames.length - 1]].flatMap(frame =>
      RAIL_WIRE_CENTERS.map(center => ({ position: placeOnFrame(frame, center), radius: RAIL_WIRE_RADIUS * 1.35 }))
    ),
    ...[guardedFrames[0], guardedFrames[guardedFrames.length - 1]].map(frame => ({
      position: placeOnFrame(frame, GUARD_WIRE_CENTER),
      radius: GUARD_WIRE_RADIUS * 1.35,
    })),
  ]
}

interface FramedPartsProps {
  frames: readonly TrackFrame[]
  geometry: BufferGeometry
  material: Material
}

function FramedParts({ frames, geometry, material }: FramedPartsProps) {
  const meshRef = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const matrix = new Matrix4()
    const backward = new Vector3()
    frames.forEach(({ position, side, up, tangent }, index) => {
      matrix.makeBasis(side, up, backward.copy(tangent).negate()).setPosition(position)
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [frames])

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, frames.length]} castShadow receiveShadow />
  )
}

export default function Track() {
  const geometries = useDisposable(createTrackGeometries)
  const supports = useMemo(() => createSupportPlan(), [])
  const wireEnds = useMemo(() => createWireEnds(), [])
  const lacqueredParts = [
    geometries.leftWire,
    geometries.rightWire,
    geometries.guardWire,
    geometries.firstRamp,
    geometries.secondRamp,
    geometries.thirdRamp,
  ]

  return (
    <>
      {lacqueredParts.map(geometry => (
        <mesh key={geometry.uuid} castShadow receiveShadow geometry={geometry} material={finishes.lacquer} />
      ))}
      <FramedParts frames={tieFrames} geometry={geometries.tie} material={finishes.lacquer} />
      <FramedParts frames={hoopFrames} geometry={geometries.hoop} material={finishes.steel} />
      <Joints joints={wireEnds} material={finishes.lacquer} />
      <Rods rods={supports.rods} material={finishes.steel} />
      <Joints joints={supports.joints} material={finishes.steel} />
      {supports.feet.map(foot => (
        <mesh key={`${foot.x},${foot.z}`} castShadow receiveShadow position={foot} material={finishes.steel}>
          <cylinderGeometry args={[0.12, 0.17, 0.09, 32]} />
        </mesh>
      ))}
    </>
  )
}
