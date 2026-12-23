import { useFrame } from '@react-three/fiber'
import { useState } from 'react'
import type { RefObject } from 'react'
import { createCameraChase } from './cameraChase'
import type { OrbitingControls } from './cameraChase'
import type { MarblePlayback } from './marblePlayback'

interface FollowCameraProps {
  isFollowing: boolean
  playbackRef: RefObject<MarblePlayback | null>
}

export default function FollowCamera({ isFollowing, playbackRef }: FollowCameraProps) {
  const [chase] = useState(createCameraChase)

  useFrame(({ camera, controls }, frameSeconds) => {
    const playback = playbackRef.current
    if (!playback || !controls) return
    chase.advance({
      camera,
      controls: controls as unknown as OrbitingControls,
      playback,
      isFollowing,
      frameSeconds,
    })
  })

  return null
}
