import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, Vector3 } from 'three'
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { viewpoints } from './viewpoints'
import type { ViewpointName } from './viewpoints'

const FLIGHT_SECONDS = 2.4

interface Flight {
  progress: number
  fromCamera: Vector3
  toCamera: Vector3
  fromTarget: Vector3
  toTarget: Vector3
}

interface ViewpointRigProps {
  viewpoint: ViewpointName
  request: number
}

export default function ViewpointRig({ viewpoint, request }: ViewpointRigProps) {
  const readStage = useThree(state => state.get)
  const controls = useThree(state => state.controls) as OrbitControls | null
  const flownRequestRef = useRef(0)
  const flightRef = useRef<Flight>({
    progress: 1,
    fromCamera: new Vector3(),
    toCamera: new Vector3(),
    fromTarget: new Vector3(),
    toTarget: new Vector3(),
  })

  useEffect(() => {
    if (!controls || flownRequestRef.current === request) return
    flownRequestRef.current = request
    const flight = flightRef.current
    flight.fromCamera.copy(readStage().camera.position)
    flight.fromTarget.copy(controls.target)
    flight.toCamera.fromArray(viewpoints[viewpoint].camera)
    flight.toTarget.fromArray(viewpoints[viewpoint].target)
    flight.progress = 0
  }, [viewpoint, request, readStage, controls])

  useEffect(() => {
    if (!controls) return
    const stopFlight = () => {
      flightRef.current.progress = 1
    }
    controls.addEventListener('start', stopFlight)
    return () => controls.removeEventListener('start', stopFlight)
  }, [controls])

  useFrame(({ camera, controls: activeControls }, elapsed) => {
    const flight = flightRef.current
    const orbit = activeControls as OrbitControls | null
    if (flight.progress >= 1 || !orbit) return
    flight.progress = Math.min(1, flight.progress + Math.min(elapsed, 0.1) / FLIGHT_SECONDS)
    const share = MathUtils.smootherstep(flight.progress, 0, 1)
    const climb = Math.sin(share * Math.PI) * flight.fromCamera.distanceTo(flight.toCamera) * 0.08
    camera.position.lerpVectors(flight.fromCamera, flight.toCamera, share)
    camera.position.y += climb
    orbit.target.lerpVectors(flight.fromTarget, flight.toTarget, share)
    orbit.update()
  })

  return null
}
