import { Matrix4, Vector3 } from 'three'
import type { FlowerModel } from '../engine/flowerModel'
import type { PetalSpec } from '../engine/petalSpec'
import { headMatrix } from './placement'
import type { HeadPosition } from './placement'

const TRIAL_COUNT = 40
const WIDEST_TRIAL_DEGREES = 26
const GOLDEN_ANGLE = 2.399963
const BLOOM_MARGIN = 1.12
const BLOOM_DEPTH_SHARE = 0.72
const SAMPLE_LIMIT = 40
const SPINE_STEPS = 6
const SPINE_SHARES = [0.3, 0.5, 0.7, 0.85, 1]
const CUP_RADIUS_SHARE = 0.85

export interface BloomBody {
  intoBloom: Matrix4
  radius: number
  height: number
}

export function bloomBody(model: FlowerModel, matrix: Matrix4): BloomBody {
  return { intoBloom: matrix.clone().invert(), radius: model.touchRadius * BLOOM_MARGIN, height: model.touchHeight }
}

function depthInside(point: Vector3, bloom: BloomBody) {
  const local = point.clone().applyMatrix4(bloom.intoBloom)
  const sideways = Math.hypot(local.x, local.z) / bloom.radius
  const upward = (local.y - bloom.height) / (bloom.radius * BLOOM_DEPTH_SHARE)
  return Math.max(0, 1 - Math.hypot(sideways, upward))
}

function spinePoint({ form, open, azimuth }: PetalSpec, reach: number) {
  const point = new Vector3(0, open.height, 0)
  const outward = new Vector3(Math.cos(azimuth), 0, Math.sin(azimuth))
  const stride = (reach * form.length * open.scale) / SPINE_STEPS
  let radius = open.radius
  for (let step = 0; step < SPINE_STEPS; step++) {
    const along = ((step + 0.5) / SPINE_STEPS) * reach
    const angle = open.lean + open.bend * along + open.tipCurl * along ** 4
    radius += Math.sin(angle) * stride
    point.y += Math.cos(angle) * stride
  }
  return point.addScaledVector(outward, radius)
}

function petalSamples(petal: PetalSpec) {
  const { stand } = petal
  if (!stand) return []
  return SPINE_SHARES.map((share) => spinePoint(petal, share).applyMatrix4(stand))
}

export function foliageSamples(model: FlowerModel) {
  const samples = model.petals.flatMap(petalSamples)
  const stride = Math.max(1, Math.floor(samples.length / SAMPLE_LIMIT))
  return samples.filter((_, index) => index % stride === 0)
}

export function cupSamples(model: FlowerModel) {
  const radius = model.touchRadius * CUP_RADIUS_SHARE
  return [0, 0.6, 1.2, 1.9].flatMap((level) =>
    [0, 1, 2, 3, 4, 5].map((side) => {
      const angle = (side / 6) * Math.PI * 2
      return new Vector3(Math.cos(angle) * radius, model.touchHeight * level, Math.sin(angle) * radius)
    }),
  )
}

function totalDepth(samples: Vector3[], matrix: Matrix4, blooms: BloomBody[]) {
  let total = 0
  for (const sample of samples) {
    const point = sample.clone().applyMatrix4(matrix)
    for (const bloom of blooms) total += depthInside(point, bloom)
  }
  return total
}

export function steerClear(
  head: HeadPosition,
  samples: Vector3[],
  blooms: BloomBody[],
  lifts: readonly number[] = [0],
): HeadPosition {
  let best = head
  let bestCost = Infinity
  for (let trial = 0; trial < TRIAL_COUNT; trial++) {
    const reach = Math.sqrt(trial / TRIAL_COUNT) * WIDEST_TRIAL_DEGREES
    const polar = Math.max(4, Math.min(92, head.polar + Math.cos(trial * GOLDEN_ANGLE) * reach))
    const sideways = Math.max(0.35, Math.sin((polar * Math.PI) / 180))
    const around = head.around + (Math.sin(trial * GOLDEN_ANGLE) * reach) / sideways
    for (const extraLift of lifts) {
      const candidate = { ...head, polar, around, lift: head.lift + extraLift }
      const cost = totalDepth(samples, headMatrix(candidate), blooms) + reach * 0.012 + extraLift * 0.6
      if (cost < bestCost) {
        best = candidate
        bestCost = cost
      }
    }
  }
  return best
}

export function stripHiddenLeaves(model: FlowerModel, matrix: Matrix4, blooms: BloomBody[]): FlowerModel {
  return {
    ...model,
    petals: model.petals.filter((petal) => totalDepth(petalSamples(petal), matrix, blooms) < 0.06),
  }
}
