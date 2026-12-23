import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'

const FRAMES_UNTIL_VISIBLE = 2

interface FirstFrameSignalProps {
  onVisible: () => void
}

export default function FirstFrameSignal({ onVisible }: FirstFrameSignalProps) {
  const drawnFramesRef = useRef(0)

  useFrame(() => {
    if (drawnFramesRef.current > FRAMES_UNTIL_VISIBLE) return
    drawnFramesRef.current += 1
    if (drawnFramesRef.current === FRAMES_UNTIL_VISIBLE) onVisible()
  })

  return null
}
