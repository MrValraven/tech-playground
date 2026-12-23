import { useEffect, useMemo } from 'react'
import { Vector3 } from 'three'
import { createScalpCapMesh } from '../../../../components/portrait/hair/scalpCapMesh'
import { createStrandMesh } from '../../../../components/portrait/hair/strandMesh'
import { useHairMotion } from '../../../../components/portrait/hair/useHairMotion'
import { PAINTER_HAIR_TONES, PAINTER_SCALP_LOOK } from './hairLook'
import type { GroomedHair } from './hairWorker'

const HAIR_MIDDLE = new Vector3(0, -0.8, 0)

function createHairParts(groomed: GroomedHair) {
  const tones = PAINTER_HAIR_TONES
  return [
    createScalpCapMesh(groomed.cap, PAINTER_SCALP_LOOK),
    createStrandMesh(groomed.long, { tones, isLoose: false, rootSpan: 0.02 }),
    createStrandMesh(groomed.loose, { tones, isLoose: true, rootSpan: 0.05 }),
    createStrandMesh(groomed.short, { tones, isLoose: true, rootSpan: 0.35 }),
  ]
}

interface HairProps {
  groomed: GroomedHair
}

export default function Hair({ groomed }: HairProps) {
  const parts = useMemo(() => createHairParts(groomed), [groomed])

  useEffect(() => () => parts.forEach(part => part.dispose()), [parts])

  useHairMotion(HAIR_MIDDLE)

  return (
    <group name="hair-ready">
      {parts.map(({ mesh }) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  )
}
