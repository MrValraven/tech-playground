import { useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { createEyeballGeometry, createTearDuctGeometry, createTearLineGeometry, tearDuctPlace } from '../eyes/eyeGeometry'
import { createEyeMaterial } from '../eyes/eyeMaterial'
import type { IrisColours } from '../eyes/eyeMaterial'
import { createFineHairGeometry } from '../eyes/fineHairGeometry'
import { createFineHairMaterial } from '../eyes/fineHairMaterial'
import type { FineHairColours } from '../eyes/fineHairMaterial'
import { createMoistTissueMaterial } from '../eyes/moistTissueMaterial'
import type { EyeShape } from '../sculpt/eyeShape'
import type { SculptedHead } from '../sculpt/figure'
import type { MouthShape } from '../sculpt/lipShape'
import { createSkinGeometry } from '../skin/skinGeometry'
import { createSkinMaterials } from '../skin/skinMaterial'
import type { SkinLook } from '../skin/skinMaterial'
import FigureMotion from './FigureMotion'

export interface HeadLook {
  name: string
  eye: EyeShape
  mouth: MouthShape
  skin: SkinLook
  iris: IrisColours
  brow: FineHairColours
  lash: FineHairColours
  outwardGaze?: number
}

function createHeadAssets(sculpted: SculptedHead, { name, eye, mouth, skin, iris, brow, lash }: HeadLook) {
  const { surface, depth } = createSkinMaterials({ name, eye, mouth, ...skin })
  return {
    surface,
    depth,
    skin: createSkinGeometry(sculpted.skin),
    brows: createFineHairGeometry(sculpted.brows),
    lashes: createFineHairGeometry(sculpted.lashes),
    eyeball: createEyeballGeometry(eye),
    tearLine: createTearLineGeometry(eye),
    tearDuct: createTearDuctGeometry(eye),
    moistTissue: createMoistTissueMaterial(),
    rightIris: createEyeMaterial({ name, eye, iris, seed: 1.7 }),
    leftIris: createEyeMaterial({ name, eye, iris, seed: 5.2 }),
    brow: createFineHairMaterial({ name, eye, ...brow, isOnLid: false }),
    lash: createFineHairMaterial({ name, eye, ...lash, isOnLid: true }),
  }
}

interface HeadProps {
  sculpted: SculptedHead
  look: HeadLook
  breeze: number
}

export default function Head({ sculpted, look, breeze }: HeadProps) {
  const rightEyeRef = useRef<Group>(null)
  const leftEyeRef = useRef<Group>(null)
  const assets = useMemo(() => createHeadAssets(sculpted, look), [sculpted, look])
  const { eye } = look

  useEffect(() => () => Object.values(assets).forEach(asset => asset.dispose()), [assets])

  return (
    <group name="head-ready">
      <FigureMotion breeze={breeze} outwardGaze={look.outwardGaze} rightEyeRef={rightEyeRef} leftEyeRef={leftEyeRef} />
      <mesh
        castShadow
        receiveShadow
        frustumCulled={false}
        geometry={assets.skin}
        material={assets.surface}
        customDepthMaterial={assets.depth}
      />
      <mesh frustumCulled={false} geometry={assets.brows} material={assets.brow} />
      <mesh frustumCulled={false} geometry={assets.lashes} material={assets.lash} />
      <mesh frustumCulled={false} geometry={assets.tearLine} material={assets.moistTissue} />
      {[-1, 1].map(mirror => (
        <mesh
          key={mirror}
          frustumCulled={false}
          position={tearDuctPlace(eye, mirror)}
          geometry={assets.tearDuct}
          material={assets.moistTissue}
        />
      ))}
      <group ref={rightEyeRef} position={[-eye.centreX, eye.centreY, eye.centreZ]}>
        <mesh receiveShadow frustumCulled={false} geometry={assets.eyeball} material={assets.rightIris} />
      </group>
      <group ref={leftEyeRef} position={[eye.centreX, eye.centreY, eye.centreZ]}>
        <mesh receiveShadow frustumCulled={false} geometry={assets.eyeball} material={assets.leftIris} />
      </group>
    </group>
  )
}
