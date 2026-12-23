import { useEffect, useMemo } from 'react'
import { createFineHairGeometry } from '../../../../components/portrait/eyes/fineHairGeometry'
import { createFineHairMaterial } from '../../../../components/portrait/eyes/fineHairMaterial'
import type { HairMesh } from '../../../../components/portrait/sculpt/fineHairs'
import { STUBBLE_COLOURS, TIAGO_LOOK } from '../skin/tiagoLook'

interface BeardAndSidesProps {
  grown: HairMesh
}

export default function BeardAndSides({ grown }: BeardAndSidesProps) {
  const geometry = useMemo(() => createFineHairGeometry(grown), [grown])
  const material = useMemo(
    () => createFineHairMaterial({ name: 'tiago-stubble', eye: TIAGO_LOOK.eye, ...STUBBLE_COLOURS, isOnLid: false, isAllAround: true }),
    [],
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  return <mesh name="beard-ready" receiveShadow frustumCulled={false} geometry={geometry} material={material} />
}
