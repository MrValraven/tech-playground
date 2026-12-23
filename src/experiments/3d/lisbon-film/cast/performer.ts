import { Group, Matrix4, Vector3 } from 'three'
import { Figure } from '../../alfama-tram/people/figure'
import type { Look } from '../../alfama-tram/people/look'
import type { Physique } from '../../alfama-tram/people/physique'
import { bearings } from './acting/bearing'
import { Breathing } from './acting/breathing'
import { Carriage } from './acting/carriage'
import { Feeling } from './acting/feeling'
import { Gaze } from './acting/gaze'
import { shortenHurriedSteps } from './acting/hurriedStride'
import { Lids } from './acting/lids'
import { rememberState } from './acting/memory'
import { Placement } from './acting/placement'
import { StandingStill } from './acting/standingStill'
import type { PathPoint } from './acting/paths'
import type { Contact } from './body/reaching'
import { Rig } from './body/rig'
import { ARM_BONE, armBone, BONE, sideSign } from './body/skeleton'
import type { Side } from './body/skeleton'
import { createWardrobe } from './body/wardrobe'
import type { Expression } from './face/face'
import { createFace } from './face/face'
import { FINGER } from './hands/handPlan'
import type { HandPose } from './hands/handPoses'
import type { LeadLook } from './looks'

export { pathLength, turnedHeading, walkedDistance } from './acting/paths'
export type { PathPoint } from './acting/paths'
export type { Capsule } from './body/colliders'
export type { Contact } from './body/reaching'
export type { Side } from './body/skeleton'
export type { Place } from './body/touchable'
export type { HandPose } from './hands/handPoses'

const isLead = (look: Look): look is LeadLook => 'name' in look

export function createPerformer(physique: Physique, look: Look) {
  const name = isLead(look) ? look.name : 'celeste'
  const seed = name === 'celeste' ? 6811 : 6229
  const group = new Group()
  const face = createFace({ name, headHeight: physique.headHeight, chinRise: physique.chin - physique.neck })
  const eyeRest = new Vector3(...face.eyeCentre)
  eyeRest.y += physique.neck
  const rig = new Rig(physique, eyeRest, bearings[name])
  const { bones, arms } = rig
  const wardrobe = createWardrobe(name, physique, bones)
  group.add(wardrobe.group, face.group)
  const breathing = new Breathing()
  const feeling = new Feeling()
  const gaze = new Gaze(seed, bearings[name])
  const lids = new Lids(seed + 1)
  const carriage = new Carriage(seed + 3)
  const standingStill = new StandingStill(seed + 2)
  let figure = new Figure(0, physique)
  let isWearingCap = false
  const placement = new Placement(
    () => figure,
    offset => {
      gaze.carry(offset)
      arms.left.reaching.carry(offset)
      arms.right.reaching.carry(offset)
      wardrobe.carry(offset)
    }
  )
  const chestCentre = new Vector3(0, 1.25 * physique.scale, 0)

  const appear = (isJump: boolean) => {
    group.visible = true
    if (isJump) wardrobe.replace()
  }

  const wearFace = () => {
    face.group.position.copy(bones.spots[BONE.head])
    face.group.quaternion.copy(bones.turns[BONE.head])
    face.restOnChest(bones.frame(BONE.chest, bones.pivots[BONE.head], chestRest))
    face.express(feeling.shown)
    face.aimEyes(gaze.eyeYaw, gaze.eyePitch)
    face.closeLids(lids.closed)
  }

  const wearCap = (hasCap: boolean) => {
    isWearingCap = hasCap
    face.setHasCap(hasCap)
  }

  const reset = () => {
    figure = shortenHurriedSteps(new Figure(0, physique))
    placement.reset()
    rig.reset()
    wardrobe.reset()
    breathing.reset()
    feeling.reset()
    gaze.reset()
    carriage.reset()
    lids.reset()
    standingStill.reset()
    wearCap(name === 'graca')
    group.visible = false
  }
  reset()

  return {
    group,
    physique,
    colliders: rig.colliders.capsules,
    get figure() {
      return figure
    },
    reset,
    enter(x: number, z: number, heading: number) {
      placement.enter(x, z, heading)
      appear(true)
    },
    stepTo(x: number, z: number, heading: number) {
      if (placement.stepTo(x, z, heading)) wardrobe.replace()
    },
    standAt(x: number, y: number, z: number, heading: number) {
      appear(placement.standAt(x, y, z, heading))
    },
    sitOn(x: number, seatHeight: number, z: number, heading: number, floor?: number) {
      appear(placement.sitOn(x, seatHeight, z, heading, floor))
    },
    rise: (seconds = 1.4) => placement.rise(seconds),
    followPath(points: readonly PathPoint[], distance: number) {
      if (placement.followPath(points, distance)) wardrobe.replace()
    },
    setHand(side: Side, pose: HandPose, share = 1, secondsToReach = 0.35) {
      arms[side].aim.offer(pose === 'offer')
      arms[side].fingers.take(pose, share, secondsToReach)
    },
    turnPalm: (side: Side, direction: Vector3 | null) => arms[side].aim.turnPalm(direction),
    pointFingers: (side: Side, direction: Vector3 | null) => arms[side].aim.fingers.aim(direction),
    reachTo(side: Side, point: Vector3 | null, secondsToReach = 0.5, contact: Contact = 'grasp', outward: Vector3 | null = null) {
      arms[side].aim.press(point && contact === 'palm' ? outward : null)
      arms[side].reaching.aim(point, secondsToReach, contact)
    },
    lookAt: (point: Vector3 | null, headShare = 0.7) => gaze.lookAt(point, headShare),
    tiltHead: (angle: number, seconds = 0.6) => carriage.tiltHead(angle, seconds),
    lean: (forward: number, seconds = 0.8) => carriage.lean(forward, seconds),
    express: (expression: Partial<Expression>, seconds = 0.4) => feeling.express(expression, seconds),
    blink: () => lids.blink(),
    closeEyes: (share: number, seconds = 0.4) => lids.close(share, seconds),
    setBreath: (depth: number, breathsPerMinute: number) => breathing.take(depth, breathsPerMinute),
    setWind: (wind: Vector3) => wardrobe.setWind(wind),
    setStillness(share: number) {
      standingStill.share = share
    },
    setHasCap: wearCap,
    eyes: (target: Vector3) => bones.carry(BONE.head, eyeRest, target),
    palm: (side: Side, target: Vector3) => handPoint(side, 'palm', target),
    grasp: (side: Side, target: Vector3) => handPoint(side, 'grasp', target),
    fingertip: (side: Side, target: Vector3, finger: keyof typeof FINGER = 'index') => arms[side].fingertip(bones, FINGER[finger], target),
    palmFrame(side: Side, matrix: Matrix4) {
      const hand = armBone(side, ARM_BONE.hand)
      const { elements } = matrix.makeRotationFromQuaternion(bones.turns[hand])
      const sign = sideSign(side)
      for (let row = 0; row < 3; row++) {
        const across = elements[row]
        const upward = elements[row + 4]
        elements[row + 8] = -sign * across
        elements[row + 4] = -upward
      }
      const [upwardX, upwardY, upwardZ] = [elements[4], elements[5], elements[6]]
      const [facingX, facingY, facingZ] = [elements[8], elements[9], elements[10]]
      elements[0] = upwardY * facingZ - upwardZ * facingY
      elements[1] = upwardZ * facingX - upwardX * facingZ
      elements[2] = upwardX * facingY - upwardY * facingX
      return matrix.setPosition(handPoint(side, 'palm', palmSpot))
    },
    chestFrame: (matrix: Matrix4) => bones.frame(BONE.chest, chestCentre, matrix),
    headFrame: (matrix: Matrix4) => bones.frame(BONE.head, bones.pivots[BONE.head], matrix),
    surface: wardrobe.surface,
    shoulder: (side: Side, target: Vector3) => target.copy(bones.spots[armBone(side, ARM_BONE.armRoot)]),
    advance(frameTime: number) {
      if (!group.visible || frameTime <= 0) return
      placement.advance(frameTime)
      standingStill.apply(figure, frameTime)
      figure.update(rig.frames, frameTime)
      standingStill.restore(figure)
      breathing.advance(frameTime)
      feeling.advance(frameTime, breathing.gasp)
      carriage.advance(gaze, figure, standingStill.share, frameTime)
      gaze.headTilt = carriage.headTilt
      rig.pose(figure, breathing, gaze, carriage, frameTime)
      wardrobe.advance(placement.seat, frameTime)
      if (gaze.isShifting) lids.blinkWithGaze()
      lids.advance(frameTime)
    },
    show() {
      if (!group.visible) return
      bones.upload()
      wardrobe.show()
      wearFace()
    },
    remember() {
      const rememberedFigure = figure
      const wasVisible = group.visible
      const wasWearingCap = isWearingCap
      const actors = [figure, placement, breathing, feeling, gaze, lids, carriage, standingStill, arms.left, arms.right, bones, rig.colliders.capsules]
      const restoreState = rememberState(wardrobe.motion ? [...actors, wardrobe.motion] : actors, UNCHANGING)
      return () => {
        figure = rememberedFigure
        group.visible = wasVisible
        if (isWearingCap !== wasWearingCap) wearCap(wasWearingCap)
        restoreState()
      }
    },
    dispose() {
      wardrobe.dispose()
      face.dispose()
      rig.dispose()
    },
  }

  function handPoint(side: Side, contact: Contact, target: Vector3) {
    const hand = armBone(side, ARM_BONE.hand)
    arms[side].contactRest(bones, contact, target)
    return target.applyQuaternion(bones.turns[hand]).add(bones.spots[hand])
  }
}

const palmSpot = new Vector3()
const chestRest = new Matrix4()
const UNCHANGING = new Set(['physique', 'pivots', 'flight', 'arms', 'legs', 'texture', 'values', 'threads', 'rest', 'limbs', 'pinned', 'before', 'goals'])

export type Performer = ReturnType<typeof createPerformer>
