import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'

const WARM_UP_SECONDS = 2
const WINDOW_SECONDS = 1.5
const LONGEST_FRAME_SECONDS = 0.25
const SLOW_FRAME_RATE = 50
const SMOOTH_FRAME_RATE = 57
const SMOOTH_WINDOWS_BEFORE_SHARPENING = 6
const MOST_CHANGES = 8
const SHARPNESS_STEP = 0.12
const SOFTEST_SHARE = 0.64

export default function SharpnessKeeper() {
  const paceRef = useRef({ seconds: -WARM_UP_SECONDS, frames: 0, smoothWindows: 0, changes: 0, share: 1 })

  useFrame(({ setDpr }, delta) => {
    const pace = paceRef.current
    if (pace.changes >= MOST_CHANGES || delta > LONGEST_FRAME_SECONDS) return
    pace.seconds += delta
    if (pace.seconds <= 0) return
    pace.frames++
    if (pace.seconds < WINDOW_SECONDS) return

    const frameRate = pace.frames / pace.seconds
    pace.seconds = 0
    pace.frames = 0
    pace.smoothWindows = frameRate > SMOOTH_FRAME_RATE ? pace.smoothWindows + 1 : 0

    const shouldSoften = frameRate < SLOW_FRAME_RATE && pace.share > SOFTEST_SHARE
    const shouldSharpen = pace.smoothWindows >= SMOOTH_WINDOWS_BEFORE_SHARPENING && pace.share < 1
    if (!shouldSoften && !shouldSharpen) return

    pace.share = Math.min(pace.share + (shouldSharpen ? SHARPNESS_STEP : -SHARPNESS_STEP), 1)
    pace.changes++
    pace.smoothWindows = 0
    setDpr(Math.min(window.devicePixelRatio, 2) * pace.share)
  })

  return null
}
