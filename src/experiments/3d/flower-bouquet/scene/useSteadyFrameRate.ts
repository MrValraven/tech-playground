import { useCallback, useRef } from 'react'
import { useThree } from '@react-three/fiber'

const FRAMES_PER_READING = 40
const SLOW_FRAME_SECONDS = 1 / 48
const LOWEST_RATIO = 1

export function useSteadyFrameRate() {
  const setDpr = useThree((state) => state.setDpr)
  const gl = useThree((state) => state.gl)
  const reading = useRef({ frames: 0, seconds: 0 })

  return useCallback(
    (delta: number) => {
      if (delta > 0.25) return
      reading.current.frames += 1
      reading.current.seconds += delta
      if (reading.current.frames < FRAMES_PER_READING) return
      const average = reading.current.seconds / reading.current.frames
      reading.current = { frames: 0, seconds: 0 }
      const ratio = gl.getPixelRatio()
      if (average > SLOW_FRAME_SECONDS && ratio > LOWEST_RATIO) setDpr(Math.max(LOWEST_RATIO, ratio * 0.84))
    },
    [gl, setDpr],
  )
}
