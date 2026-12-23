import { Vector3 } from 'three'
import { FUNNEL, HELIX_RADIUS, funnelCenter, railFrames, rampFrames } from './course'
import { WHEEL } from './dimensions'
import { placeOnFrame } from './sweep'
import type { TrackFrame } from './sweep'

export interface Rod {
  from: Vector3
  to: Vector3
  radius: number
}

export interface Joint {
  position: Vector3
  radius: number
}

const POST_RADIUS = 0.044
const ARM_RADIUS = 0.032
const TIE_BOTTOM = -0.32
const HELIX_START_SHARE = 0.44
const HELIX_END_SHARE = 0.86
const RACK_DEPTH_OFFSET = 0.62
const RACK_BELOW_CHANNEL = 0.16

const frameAt = (distance: number) =>
  railFrames.reduce((nearest, frame) =>
    Math.abs(frame.distance - distance) < Math.abs(nearest.distance - distance) ? frame : nearest
  )

const railLength = railFrames[railFrames.length - 1].distance

function findHelixCenter() {
  const helixFrames = railFrames.filter(
    ({ distance }) => distance > railLength * 0.5 && distance < railLength * 0.8
  )
  const total = helixFrames.reduce(
    (sum, frame) => sum.add(frame.position.clone().addScaledVector(levelSide(frame), -HELIX_RADIUS)),
    new Vector3()
  )
  return total.divideScalar(helixFrames.length)
}

function levelSide({ tangent }: TrackFrame) {
  return tangent.clone().cross(new Vector3(0, 1, 0)).normalize()
}

const helixCenter = findHelixCenter()

interface PostPlan {
  x: number
  z: number
  trackDistance: number
}

const RAIL_POSTS: readonly PostPlan[] = [
  { x: -4.1, z: -1.15, trackDistance: 4.6 },
  { x: -2.75, z: 1.45, trackDistance: 6.9 },
]

interface SupportPlan {
  rods: Rod[]
  joints: Joint[]
  feet: Vector3[]
}

function addPost(plan: SupportPlan, x: number, z: number, top: number, radius = POST_RADIUS) {
  plan.rods.push({ from: new Vector3(x, 0, z), to: new Vector3(x, top, z), radius })
  plan.joints.push({ position: new Vector3(x, top, z), radius: radius * 1.45 })
  plan.feet.push(new Vector3(x, 0, z))
}

function addArm(plan: SupportPlan, from: Vector3, to: Vector3) {
  plan.rods.push({ from, to, radius: ARM_RADIUS })
  plan.joints.push({ position: from.clone(), radius: POST_RADIUS * 1.35 })
  plan.joints.push({ position: to.clone(), radius: ARM_RADIUS * 1.6 })
}

function addRailPosts(plan: SupportPlan) {
  for (const { x, z, trackDistance } of RAIL_POSTS) {
    const attachment = placeOnFrame(frameAt(trackDistance), [0, TIE_BOTTOM])
    addPost(plan, x, z, attachment.y + 0.16)
    addArm(plan, new Vector3(x, attachment.y, z), attachment)
  }
}

function addHelixMast(plan: SupportPlan) {
  const helixTop = frameAt(railLength * HELIX_START_SHARE).position.y
  addPost(plan, helixCenter.x, helixCenter.z, helixTop + 0.75, 0.075)
  const lastArm = railLength * HELIX_END_SHARE
  const quarterTurn = (Math.PI * 2 * HELIX_RADIUS) / 3
  for (let distance = railLength * HELIX_START_SHARE; distance < lastArm; distance += quarterTurn) {
    const attachment = placeOnFrame(frameAt(distance), [0, TIE_BOTTOM])
    addArm(plan, new Vector3(helixCenter.x, attachment.y, helixCenter.z), attachment)
  }
}

function addFunnelPosts(plan: SupportPlan) {
  const rimHeight = funnelCenter.y - 0.03
  for (const { x, z } of [RAIL_POSTS[1], helixCenter, { x: funnelCenter.x - 2.15, z: funnelCenter.z - 0.75 }]) {
    const post = new Vector3(x, rimHeight, z)
    const inward = funnelCenter.clone().setY(rimHeight).sub(post)
    const reach = inward.length() - FUNNEL.rimRadius - 0.03
    addArm(plan, post, post.clone().addScaledVector(inward.normalize(), reach))
  }
  addPost(plan, funnelCenter.x - 2.15, funnelCenter.z - 0.75, rimHeight + 0.14)
}

function addRampRack(plan: SupportPlan) {
  const depth = funnelCenter.z - RACK_DEPTH_OFFSET
  const leftPost = -2.95
  const rightPost = 2.72
  let rackTop = 0
  for (const frames of rampFrames) {
    const runFrames = frames.filter(({ tangent }) => Math.abs(tangent.y) < 0.12)
    const first = runFrames[0].position
    const last = runFrames[runFrames.length - 1].position
    const slope = (last.y - first.y) / (last.x - first.x)
    const heightAt = (x: number) => first.y - 0.265 - RACK_BELOW_CHANNEL + (x - first.x) * slope
    const left = new Vector3(leftPost, heightAt(leftPost), depth)
    const right = new Vector3(rightPost, heightAt(rightPost), depth)
    rackTop = Math.max(rackTop, left.y, right.y)
    plan.rods.push({ from: left, to: right, radius: 0.04 })
    plan.joints.push({ position: left, radius: 0.08 }, { position: right, radius: 0.08 })
    for (const share of [0.12, 0.5, 0.88]) {
      const x = first.x + (last.x - first.x) * share
      addArm(
        plan,
        new Vector3(x, heightAt(x), depth),
        new Vector3(x, heightAt(x) + RACK_BELOW_CHANNEL - 0.01, funnelCenter.z)
      )
    }
  }
  addPost(plan, leftPost, depth, rackTop + 0.16)
  addPost(plan, rightPost, depth, rackTop + 0.16)
}

export const hoopFrames = [0.45, 1.3, 2.15].map(frameAt)

function addReleasePosts(plan: SupportPlan) {
  const behindWheel = WHEEL.z - 0.75
  for (const frame of [hoopFrames[0], hoopFrames[2]]) {
    const attachment = placeOnFrame(frame, [0, 0.4])
    addPost(plan, attachment.x, behindWheel, attachment.y + 0.16)
    addArm(plan, new Vector3(attachment.x, attachment.y, behindWheel), attachment)
  }
}

export function createSupportPlan(): SupportPlan {
  const plan: SupportPlan = { rods: [], joints: [], feet: [] }
  addRailPosts(plan)
  addHelixMast(plan)
  addFunnelPosts(plan)
  addRampRack(plan)
  addReleasePosts(plan)
  return plan
}
