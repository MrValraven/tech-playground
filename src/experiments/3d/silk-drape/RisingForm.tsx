import { useFrame } from '@react-three/fiber'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { MathUtils } from 'three'
import type { Group } from 'three'

const HIDDEN_DEPTH = -2.9
const RISE_DELAY = 0.42

interface RisingFormProps {
  isChosen: boolean
  children: ReactNode
}

export default function RisingForm({ isChosen, children }: RisingFormProps) {
  const [startHeight] = useState(isChosen ? 0 : HIDDEN_DEPTH)
  const groupRef = useRef<Group>(null)
  const chosenSecondsRef = useRef(isChosen ? RISE_DELAY : 0)

  useFrame((_, elapsed) => {
    const group = groupRef.current
    if (!group) return
    chosenSecondsRef.current = isChosen ? chosenSecondsRef.current + Math.min(elapsed, 0.1) : 0
    const target = isChosen && chosenSecondsRef.current >= RISE_DELAY ? 0 : isChosen ? group.position.y : HIDDEN_DEPTH
    group.position.y = MathUtils.damp(group.position.y, target, 7.5, Math.min(elapsed, 0.1))
    if (Math.abs(group.position.y) < 0.0008) group.position.y = 0
    group.visible = group.position.y > HIDDEN_DEPTH + 0.05
  })

  return <group ref={groupRef} position-y={startHeight}>{children}</group>
}
