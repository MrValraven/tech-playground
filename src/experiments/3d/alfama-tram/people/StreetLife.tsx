import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { createStreetLife } from './crowdStage'

interface StreetLifeProps {
  crowd: number
}

export default function StreetLife({ crowd }: StreetLifeProps) {
  const life = useMemo(() => createStreetLife(), [])

  useEffect(() => () => life.dispose(), [life])

  useFrame((_, elapsed) => life.update(Math.min(elapsed, 0.1), crowd))

  return <primitive object={life.group} />
}
