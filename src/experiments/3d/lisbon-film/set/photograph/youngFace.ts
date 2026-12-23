import { Group, Mesh } from 'three'
import type { Material } from 'three'
import { createFringeMaterial, growBrowsAndLashes } from '../../cast/face/eyes/browsAndLashes'
import { createEyeballs } from '../../cast/face/eyes/eyeballs'
import type { Expression } from '../../cast/face/face'
import { createHairMaterial } from '../../cast/face/hair/hairMaterial'
import { createScalp } from '../../cast/face/hair/scalp'
import { createLidPose } from '../../cast/face/lidPose'
import { EXPRESSION_ORDER } from '../../cast/face/sculpt/expressions'
import { chooseSkinFaces } from '../../cast/face/sculpt/skinFaces'
import { buildSkin } from '../../cast/face/sculpt/skinSurface'
import { BLEND_COUNT, LOWER_LID, UPPER_LID } from '../../cast/face/sculpt/surfaceCanvas'
import { createHeadUniforms, followHead } from '../../cast/face/skin/headLight'
import { castWithFewerFaces } from '../../cast/face/skin/lightShadow'
import { createSkinMaterial } from '../../cast/face/skin/skinMaterial'
import { paintWrinkles } from '../../cast/face/skin/wrinkles'
import { createJewelMaterial, growBun, growCloudOfCurls, hangHoops, tuckFlowers } from './youngHair'
import type { YoungLook } from './youngPlans'

const BRIGHT_EYES = { smile: 0.3, wonder: 0.42 }
const HAIR_FINISH = { bun: { strands: 9, contrast: 0.42 }, cloud: { strands: 4, contrast: 1.1 } }

export function createYoungFace({ plan, physique, hair }: YoungLook) {
  const uniforms = createHeadUniforms()
  const group = new Group()
  const head = new Group()
  const chinRise = physique.chin - physique.neck
  head.position.y = chinRise
  head.scale.setScalar(physique.headHeight)
  group.add(head)

  const skin = buildSkin(plan)
  const wrinkles = paintWrinkles([])
  const skinMaterial = createSkinMaterial(plan, wrinkles, uniforms)
  const skinMesh = new Mesh(skin.geometry, skinMaterial)
  const fringeMaterial = createFringeMaterial()
  const fringe = new Mesh(growBrowsAndLashes(plan, skin), fringeMaterial)
  const blends = Array.from({ length: BLEND_COUNT }, () => 0)
  skinMesh.morphTargetInfluences = blends
  fringe.morphTargetInfluences = blends
  const eyeballs = createEyeballs(plan, uniforms)
  const scalp = createScalp(plan, skin.shape.skull)
  const skinFaces = chooseSkinFaces(skin, scalp, false)
  castWithFewerFaces(skinMesh, skinFaces.shown, skinFaces.casting)

  const finish = HAIR_FINISH[hair]
  const hairMaterial = createHairMaterial(uniforms, plan.tones.hairLight, finish.strands, finish.contrast)
  const grown = hair === 'bun' ? growBun(plan, scalp) : growCloudOfCurls(plan)
  const tresses = grown.map(({ geometry, shown, casting }) => {
    const mesh = new Mesh(geometry, hairMaterial)
    castWithFewerFaces(mesh, shown, casting)
    return mesh
  })
  const jewelMaterial = createJewelMaterial(hair === 'bun' ? 0.8 : 0.25)
  const jewels = new Mesh(hair === 'bun' ? tuckFlowers(scalp) : hangHoops(skin.lobes), jewelMaterial)
  jewels.castShadow = true

  const meshes = [skinMesh, fringe, jewels, ...tresses]
  for (const mesh of meshes) mesh.receiveShadow = true
  for (const mesh of [skinMesh, ...tresses]) followHead(mesh, uniforms)
  head.add(...meshes, eyeballs.mesh)
  group.traverse(part => {
    part.frustumCulled = false
  })
  const lids = createLidPose()
  const materials: Material[] = [skinMaterial, fringeMaterial, hairMaterial, jewelMaterial]

  return {
    group,
    eyeCentre: [0, chinRise + physique.headHeight * plan.eye.y, physique.headHeight * (plan.eye.z + plan.eye.radius)] as const,
    act(expression: Expression, eyeYaw: number, eyePitch: number) {
      EXPRESSION_ORDER.forEach((name, blend) => {
        blends[blend] = expression[name]
      })
      uniforms.smileShare.value = expression.smile
      uniforms.browShare.value = expression.browLift
      eyeballs.aim(eyeYaw, eyePitch)
      lids.express({ ...expression, ...BRIGHT_EYES })
      lids.follow(eyeYaw, eyePitch)
      const { upper, lower } = lids.read()
      blends[UPPER_LID] = uniforms.lidsClosed.value[0] = upper
      blends[LOWER_LID] = uniforms.lidsClosed.value[1] = lower
    },
    dispose() {
      eyeballs.dispose()
      wrinkles.dispose()
      for (const { geometry } of meshes) geometry.dispose()
      for (const material of materials) material.dispose()
    },
  }
}
