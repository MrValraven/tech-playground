import { Group, Mesh, Vector3 } from 'three'
import { createCrowdMaterial, createCrowdShadowMaterial } from '../../../alfama-tram/people/crowdMaterial'
import { Figure, POSE } from '../../../alfama-tram/people/figure'
import type { Bearing } from '../../cast/acting/bearing'
import { Breathing } from '../../cast/acting/breathing'
import { Carriage } from '../../cast/acting/carriage'
import { Gaze } from '../../cast/acting/gaze'
import type { Contact } from '../../cast/body/reaching'
import { Rig } from '../../cast/body/rig'
import { BONE, SIDES } from '../../cast/body/skeleton'
import type { Side } from '../../cast/body/skeleton'
import { createWornMesh } from '../../cast/body/wornMesh'
import type { Expression } from '../../cast/face/face'
import { modelHands } from '../../cast/hands/handMesh'
import type { HandPose } from '../../cast/hands/handPoses'
import { FineFigureMesh } from './fineFigureMesh'
import { BareArmGarments, dressForSummer } from './summerDress'
import type { Swing } from './summerDress'
import { drapeShawl } from './wornShawl'
import { createYoungFace } from './youngFace'
import type { YoungLook } from './youngPlans'

const STEP = 1 / 60
const STEADY: Bearing = { ribsTilt: 0, ribsTwist: 0, headYaw: 0, headRoll: 0, armRoom: 0, shoulderDrop: { left: 0, right: 0 } }

export interface HeldHand {
  at: Vector3
  contact: Contact
  palm: Vector3
  fingers: Vector3
  pose: HandPose
  share: number
}

export interface Stance {
  x: number
  z: number
  heading: number
  body: Partial<Record<keyof typeof POSE, number>>
  hands: Record<Side, HeldHand>
  headShare: number
  expression: Expression
  swing: Swing
  shawlFlight?: number
}

export function createYoungWoman(look: YoungLook, stance: Stance) {
  const { physique } = look
  const face = createYoungFace(look)
  const eyeRest = new Vector3(...face.eyeCentre).setY(face.eyeCentre[1] + physique.neck)
  const rig = new Rig(physique, eyeRest, STEADY)
  const { bones, arms, frames } = rig
  const breathing = new Breathing()
  const gaze = new Gaze(look.plan.seed, STEADY)
  const uprightCarriage = new Carriage(look.plan.seed)
  const garments = new BareArmGarments()
  modelHands(garments, physique, look.hands)
  dressForSummer(garments, look, stance.swing)
  const worn = createWornMesh(garments, physique, bones, look.hands.boniness)
  worn.mesh.frustumCulled = false
  const group = new Group()
  group.add(worn.mesh, face.group)

  const figure = new Figure(0, physique)
  figure.placeAt(stance.x, 0, stance.z, stance.heading)
  figure.isWanted = true
  figure.presence = 1
  figure.poseRate = 1000
  figure.footing = 'choreographed'
  for (const [part, amount] of Object.entries(stance.body)) figure.aim[POSE[part as keyof typeof POSE]] += amount
  for (const side of SIDES) {
    const { at, contact, palm, fingers, pose, share } = stance.hands[side]
    figure.holdHandAt(side, at.x, at.y, at.z)
    arms[side].reaching.aim(at, 0.01, contact)
    arms[side].aim.turnPalm(palm)
    arms[side].aim.fingers.aim(fingers)
    arms[side].fingers.take(pose, share, 0.1)
  }

  const shawl = stance.shawlFlight === undefined ? null : wearShawl(stance.shawlFlight)

  function wearShawl(flight: number) {
    const mesh = new FineFigureMesh()
    mesh.startFigure(0)
    drapeShawl(mesh, physique, flight)
    const cloth = new Mesh(mesh.build(), createCrowdMaterial(frames.texture))
    cloth.customDepthMaterial = createCrowdShadowMaterial(frames.texture)
    cloth.castShadow = true
    cloth.receiveShadow = true
    cloth.frustumCulled = false
    group.add(cloth)
    return cloth
  }

  return {
    group,
    settle(steps: number) {
      for (let step = 0; step < steps; step++) {
        figure.update(frames, STEP)
        breathing.advance(STEP)
        rig.pose(figure, breathing, gaze, uprightCarriage, STEP)
      }
      bones.upload()
      frames.upload()
      worn.show()
      face.group.position.copy(bones.spots[BONE.head])
      face.group.quaternion.copy(bones.turns[BONE.head])
      face.act(stance.expression, gaze.eyeYaw, gaze.eyePitch)
    },
    lookAt: (point: Vector3) => gaze.lookAt(point, stance.headShare),
    eyes: () => bones.carry(BONE.head, eyeRest, new Vector3()),
    dispose() {
      face.dispose()
      worn.dispose()
      if (shawl) {
        shawl.geometry.dispose()
        shawl.material.dispose()
        shawl.customDepthMaterial?.dispose()
      }
      rig.dispose()
    },
  }
}
