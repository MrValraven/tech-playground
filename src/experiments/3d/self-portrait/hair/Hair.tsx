import { useEffect, useMemo } from 'react'
import { Vector3 } from 'three'
import { createScalpCapMesh } from '../../../../components/portrait/hair/scalpCapMesh'
import { createStrandMesh } from '../../../../components/portrait/hair/strandMesh'
import { useHairMotion } from '../../../../components/portrait/hair/useHairMotion'
import { TIAGO_HAIR_TONES, TIAGO_SCALP_LOOK } from './hairLook'
import type { GroomedTop } from './hairWorker'

const HAIR_MIDDLE = new Vector3(0, 0.6, 0)

function createHairParts(groomed: GroomedTop) {
  const tones = TIAGO_HAIR_TONES
  return [
    createScalpCapMesh(groomed.cap, TIAGO_SCALP_LOOK),
    createStrandMesh(groomed.long, { tones, isLoose: false, rootSpan: 0.03 }),
    createStrandMesh(groomed.loose, { tones, isLoose: true, rootSpan: 0.06 }),
    createStrandMesh(groomed.edge, { tones, isLoose: true, rootSpan: 0.25 }),
  ]
}

interface HairProps {
  groomed: GroomedTop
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
