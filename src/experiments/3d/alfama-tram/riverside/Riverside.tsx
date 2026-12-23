import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { createRiversideWorld } from './riversideWorld'

interface RiversideProps {
  traffic: number
}

export default function Riverside({ traffic }: RiversideProps) {
  const world = useMemo(() => createRiversideWorld(), [])

  useEffect(() => () => world.dispose(), [world])

  useFrame((_, elapsed) => world.advance(Math.min(elapsed, 0.1), traffic))

  return <primitive object={world.group} />
}
