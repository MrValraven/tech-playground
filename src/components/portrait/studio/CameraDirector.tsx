import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, Spherical, Vector3 } from 'three'
import type { EventDispatcher } from 'three'

interface OrbitLikeControls extends EventDispatcher<{ start: object }> {
  target: Vector3
  update: () => void
}

type Place = [number, number, number]

export interface CameraView {
  position: Place
  target: Place
}

interface CameraDirectorProps<Name extends string> {
  views: Record<Name, CameraView>
  view: Name
}

const TRAVEL_SECONDS = 1.7

function easeTravel(share: number) {
  return share < 0.5 ? 4 * share ** 3 : 1 - (-2 * share + 2) ** 3 / 2
}

function turnBetween(start: number, end: number, share: number) {
  const difference = MathUtils.euclideanModulo(end - start + Math.PI, Math.PI * 2) - Math.PI
  return start + difference * share
}

export default function CameraDirector<Name extends string>({ views, view }: CameraDirectorProps<Name>) {
  const get = useThree(state => state.get)
  const controls = useThree(state => state.controls) as unknown as OrbitLikeControls | null
  const shownViewRef = useRef(view)
  const travelRef = useRef({
    isMoving: false,
    progress: 0,
    startTarget: new Vector3(),
    endTarget: new Vector3(),
    startOrbit: new Spherical(),
    endOrbit: new Spherical(),
    orbit: new Spherical(),
    offset: new Vector3(),
  })

  useEffect(() => {
    if (!controls) return
    const stopTravel = () => {
      travelRef.current.isMoving = false
    }
    controls.addEventListener('start', stopTravel)
    return () => controls.removeEventListener('start', stopTravel)
  }, [controls])

  useEffect(() => {
    if (!controls || shownViewRef.current === view) return
    shownViewRef.current = view
    const travel = travelRef.current
    const { position, target } = views[view]
    travel.startTarget.copy(controls.target)
    travel.endTarget.set(...target)
    travel.startOrbit.setFromVector3(travel.offset.copy(get().camera.position).sub(controls.target))
    travel.endOrbit.setFromVector3(travel.offset.set(...position).sub(travel.endTarget))
    travel.progress = 0
    travel.isMoving = true
  }, [views, view, controls, get])

  useFrame(({ camera }, delta) => {
    const travel = travelRef.current
    if (!travel.isMoving || !controls) return
    travel.progress = Math.min(travel.progress + delta / TRAVEL_SECONDS, 1)
    const share = easeTravel(travel.progress)
    travel.orbit.set(
      MathUtils.lerp(travel.startOrbit.radius, travel.endOrbit.radius, share),
      MathUtils.lerp(travel.startOrbit.phi, travel.endOrbit.phi, share),
      turnBetween(travel.startOrbit.theta, travel.endOrbit.theta, share),
    )
    controls.target.lerpVectors(travel.startTarget, travel.endTarget, share)
    camera.position.copy(controls.target).add(travel.offset.setFromSpherical(travel.orbit))
    controls.update()
    if (travel.progress === 1) travel.isMoving = false
  })

  return null
}
