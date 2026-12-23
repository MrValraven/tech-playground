import { useFrame } from '@react-three/fiber'
import { Physics, useRapier } from '@react-three/rapier'
import { useEffect, useRef } from 'react'
import type { Group } from 'three'
import Fixtures from './Fixtures'
import FollowCamera from './FollowCamera'
import LiftWheel from './LiftWheel'
import { createMarbleMachine } from './marbleMachine'
import { advancePlayback, createPlayback } from './marblePlayback'
import type { MarblePlayback } from './marblePlayback'
import Marbles from './Marbles'
import Track from './Track'

interface MarbleRunProps {
  marbleCount: number
  gravity: number
  speed: number
  isFollowing: boolean
}

function RunningMachine({ marbleCount, gravity, speed, isFollowing }: MarbleRunProps) {
  const { rapier } = useRapier()
  const playbackRef = useRef<MarblePlayback | null>(null)
  const wheelRef = useRef<Group>(null)

  useEffect(() => {
    const machine = createMarbleMachine(rapier)
    playbackRef.current = createPlayback(machine)
    return () => {
      playbackRef.current = null
      machine.dispose()
    }
  }, [rapier])

  useEffect(() => {
    playbackRef.current?.machine.setGravity(gravity)
  }, [gravity, rapier])

  useEffect(() => {
    playbackRef.current?.machine.setMarbleCount(marbleCount)
  }, [marbleCount, rapier])

  useFrame((_, frameSeconds) => {
    const playback = playbackRef.current
    if (!playback || !wheelRef.current) return
    advancePlayback(playback, frameSeconds, speed)
    const { previousWheelAngle, wheelAngle } = playback.machine
    wheelRef.current.rotation.z = previousWheelAngle + (wheelAngle - previousWheelAngle) * playback.blend
  })

  return (
    <>
      <LiftWheel wheelRef={wheelRef} />
      <Marbles playbackRef={playbackRef} />
      <FollowCamera isFollowing={isFollowing} playbackRef={playbackRef} />
    </>
  )
}

export default function MarbleRun(props: MarbleRunProps) {
  return (
    <>
      <Fixtures />
      <Track />
      <Physics paused>
        <RunningMachine {...props} />
      </Physics>
    </>
  )
}
