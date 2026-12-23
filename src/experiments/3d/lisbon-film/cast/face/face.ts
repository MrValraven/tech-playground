import { Group, Mesh, Sphere, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import { createEyeballs } from './eyes/eyeballs'
import { createFringeMaterial, growBrowsAndLashes } from './eyes/browsAndLashes'
import { growCurls } from './hair/curls'
import { growGatheredHair } from './hair/gatheredHair'
import type { HairCanvas } from './hair/hairCanvas'
import { createHairMaterial } from './hair/hairMaterial'
import { createScalp } from './hair/scalp'
import { createLidPose } from './lidPose'
import { celestePlan, celesteWrinkles } from './plans/celeste'
import { gracaPlan, gracaWrinkles } from './plans/graca'
import { EXPRESSION_ORDER } from './sculpt/expressions'
import { smooth } from './sculpt/forms'
import { chooseSkinFaces } from './sculpt/skinFaces'
import { buildSkin } from './sculpt/skinSurface'
import { createThroatPose, layThroat } from './sculpt/throat'
import { BLEND_COUNT, LOWER_LID, SMILE, UPPER_LID } from './sculpt/surfaceCanvas'
import { createHeadUniforms, followHead } from './skin/headLight'
import { castWithFewerFaces } from './skin/lightShadow'
import { createSkinMaterial } from './skin/skinMaterial'
import { paintWrinkles } from './skin/wrinkles'
import { createCap } from './wear/cap'
import { createEarrings, createGold } from './wear/earrings'

const HEAD_ROOM = 1.7
const SORROW = EXPRESSION_ORDER.indexOf('sorrow')
const MOUTH_OPEN = EXPRESSION_ORDER.indexOf('mouthOpen')
const TEETH_SHOWN = 0.26
const LIPS_PARTED = 0.03

export interface Expression {
  smile: number
  sorrow: number
  wonder: number
  browLift: number
  mouthOpen: number
}

export interface FaceTraits {
  name: 'celeste' | 'graca'
  headHeight: number
  chinRise: number
}

export interface Face {
  group: Group
  eyeCentre: readonly [number, number, number]
  express: (expression: Expression) => void
  aimEyes: (yaw: number, pitch: number) => void
  closeLids: (share: number) => void
  setHasCap: (hasCap: boolean) => void
  restOnChest: (chestFrame: Matrix4) => void
  remember: () => () => void
  dispose: () => void
}

export function createFace(traits: FaceTraits): Face {
  const isCeleste = traits.name === 'celeste'
  const plan = isCeleste ? celestePlan : gracaPlan
  const uniforms = createHeadUniforms()
  const group = new Group()
  group.name = traits.name
  const head = new Group()
  head.position.y = traits.chinRise
  head.scale.setScalar(traits.headHeight)
  group.add(head)

  const skin = buildSkin(plan)
  const wrinkles = paintWrinkles(isCeleste ? celesteWrinkles : gracaWrinkles)
  const throat = isCeleste ? undefined : createThroatPose(traits.headHeight, traits.chinRise)
  if (throat) layThroat(skin)
  uniforms.curlShare.value = isCeleste ? 0 : 1
  const skinMaterial = createSkinMaterial(plan, wrinkles, uniforms, throat)
  const skinMesh = new Mesh(skin.geometry, skinMaterial)
  const fringeMaterial = createFringeMaterial()
  const fringe = new Mesh(growBrowsAndLashes(plan, skin), fringeMaterial)
  const blends = Array.from({ length: BLEND_COUNT }, () => 0)
  skinMesh.morphTargetInfluences = blends
  fringe.morphTargetInfluences = blends
  const eyeballs = createEyeballs(plan, uniforms)

  const scalp = createScalp(plan, skin.shape.skull)
  const skinFaces = chooseSkinFaces(skin, scalp, !isCeleste)
  castWithFewerFaces(skinMesh, skinFaces.shown, skinFaces.casting)
  const { always, bareheaded } = isCeleste ? growGatheredHair(plan, scalp) : growCurls(plan)
  const hairMaterial = createHairMaterial(uniforms, plan.tones.hairLight, isCeleste ? 9 : 4, isCeleste ? 0.42 : 1.1)
  const growHair = ({ geometry, shown, casting }: ReturnType<HairCanvas['build']>) => {
    const mesh = new Mesh(geometry, hairMaterial)
    castWithFewerFaces(mesh, shown, casting)
    return mesh
  }
  const hair = growHair(always)
  const crownHair = bareheaded && growHair(bareheaded)
  const gold = createGold()
  const cap = isCeleste ? null : createCap(gold)
  const jewels = createEarrings(skin.lobes, gold, isCeleste ? 0.036 : 0.06)

  const solids = [skinMesh, hair, jewels, ...(crownHair ? [crownHair] : []), ...(cap ? (cap.group.children as Mesh[]) : [])]
  jewels.castShadow = true
  if (cap) for (const mesh of [cap.crown, cap.peak]) mesh.castShadow = true
  for (const mesh of [...solids, fringe]) {
    mesh.receiveShadow = true
    mesh.geometry.boundingSphere = new Sphere(new Vector3(0, traits.headHeight * 0.6, 0), traits.headHeight * HEAD_ROOM)
  }
  for (const mesh of [skinMesh, hair, crownHair]) if (mesh) followHead(mesh, uniforms)
  head.add(skinMesh, fringe, eyeballs.mesh, hair, jewels)
  if (crownHair) head.add(crownHair)
  if (cap) head.add(cap.group)

  const lids = createLidPose()
  const poseLids = () => {
    const { upper, lower } = lids.read()
    blends[UPPER_LID] = uniforms.lidsClosed.value[0] = upper
    blends[LOWER_LID] = uniforms.lidsClosed.value[1] = lower
  }

  const shown = { expression: { smile: 0, sorrow: 0, wonder: 0, browLift: 0, mouthOpen: 0 }, yaw: 0, pitch: 0, closed: 0, hasCap: false }
  const face: Face = {
    group,
    eyeCentre: [0, traits.chinRise + traits.headHeight * plan.eye.y, traits.headHeight * (plan.eye.z + plan.eye.radius)],
    express(expression) {
      Object.assign(shown.expression, expression)
      EXPRESSION_ORDER.forEach((name, blend) => {
        blends[blend] = expression[name]
      })
      blends[SMILE] = Math.pow(expression.smile, 0.8)
      blends[SORROW] = expression.sorrow * (1 - expression.smile * 0.6)
      blends[MOUTH_OPEN] = Math.min(1, expression.mouthOpen + TEETH_SHOWN * smooth(0.5, 0.95, expression.smile) + LIPS_PARTED * expression.sorrow * (1 - expression.smile))
      uniforms.smileShare.value = expression.smile
      uniforms.wetShare.value = smooth(0.2, 0.95, expression.sorrow + expression.wonder + Math.min(expression.smile, expression.wonder) * 0.5)
      uniforms.browShare.value = Math.min(1, expression.browLift + expression.wonder * 0.75 + expression.sorrow * 0.4)
      lids.express(expression)
      poseLids()
    },
    aimEyes(yaw, pitch) {
      shown.yaw = yaw
      shown.pitch = pitch
      eyeballs.aim(yaw, pitch)
      lids.follow(yaw, pitch)
      poseLids()
    },
    closeLids(share) {
      shown.closed = share
      lids.close(share)
      poseLids()
    },
    setHasCap(hasCap) {
      shown.hasCap = hasCap
      if (!cap) return
      cap.group.visible = hasCap
      if (crownHair) crownHair.visible = !hasCap
      uniforms.capShare.value = hasCap ? 1 : 0
    },
    restOnChest: chestFrame => throat?.rest(chestFrame, group),
    remember() {
      const { yaw, pitch, closed, hasCap } = shown
      const expression = { ...shown.expression }
      return () => {
        face.express(expression)
        face.aimEyes(yaw, pitch)
        face.closeLids(closed)
        face.setHasCap(hasCap)
      }
    },
    dispose() {
      eyeballs.dispose()
      cap?.dispose()
      for (const mesh of [skinMesh, fringe, hair, jewels, crownHair]) mesh?.geometry.dispose()
      for (const material of [skinMaterial, fringeMaterial, hairMaterial, gold, wrinkles]) material.dispose()
    },
  }
  face.setHasCap(false)
  return face
}
