import { Vector3 } from 'three'
import { PROPORTIONS } from '../arranging/proportions'
import type { Random } from '../engine/random'
import type { FoldField } from './folds'
import { wrapAngle } from './folds'
import { blend, easeBetween } from './surfaceGrid'
import type { StemHead } from './wrapping'

const FULL_TURN = Math.PI * 2
const HEADINGS = 144
const GATHER_LENGTH = 0.2
const NECK_RADIUS = PROPORTIONS.bindingRadius - 0.01
const FRONT_ELEVATION = 0.63
const BACK_ELEVATION = 0.9
const SKIRT_ELEVATION = 1.2
const BLOOM_LIFT_SHARE = 0.2
const YIELD_SOFTNESS = 0.05
const OPEN_PETAL_REACH = 1.12
const CUPPING_DEPTH = 0.3
const HUGGING_SHARE = 0.6
const PERCH_AROUND = 0.43
const PERCH_DISTANCE = 1.3
const PERCH_LAYER = 3
const PERCH_HEIGHT = 2.2
const PERCH_FORWARD = 0.05
const PERCH_ROOM_BEHIND = 0.065

export interface SheetPlace {
  around: number
  distance: number
  lift: number
  layer: number
}

export interface PaperCone {
  pointAt: (place: SheetPlace) => Vector3
  openingAt: (distance: number) => number
  perch: Vector3
  isOverFace: (point: Vector3) => boolean
  raiseToPerch: (point: Vector3, around: number, belowRim: number) => Vector3
  keepBehindPerch: (point: Vector3, layer: number) => Vector3
}

interface Bloom {
  centre: Vector3
  facing: Vector3
  radius: number
}

function bloomsOn(heads: StemHead[]): Bloom[] {
  return heads
    .filter((head): head is Required<StemHead> => head.radius !== undefined)
    .map(({ point, direction, radius }) => ({
      centre: point.clone().addScaledVector(direction, radius * BLOOM_LIFT_SHARE),
      facing: direction,
      radius,
    }))
}

function yieldToBlooms(point: Vector3, blooms: Bloom[], layer: number) {
  const away = new Vector3()
  for (const { centre, radius } of blooms) {
    away.subVectors(point, centre)
    const distance = away.length()
    const kept = radius * OPEN_PETAL_REACH + 0.045 + layer * 0.016
    if (distance > kept + 0.2 || distance < 0.05) continue
    const over = distance - kept
    const yielded = kept + (over + Math.sqrt(over * over + YIELD_SOFTNESS * YIELD_SOFTNESS)) / 2
    const fading = 1 - easeBetween(kept, kept + 0.2, distance)
    point.addScaledVector(away, ((yielded - distance) * fading) / distance)
  }
  return point
}

function isOverFace(point: Vector3, blooms: Bloom[]) {
  const away = new Vector3()
  return blooms.some(({ centre, facing, radius }) => {
    away.subVectors(point, centre)
    const ahead = away.dot(facing)
    if (ahead < radius * CUPPING_DEPTH || ahead > radius * 2.6) return false
    return Math.sqrt(Math.max(away.lengthSq() - ahead * ahead, 0)) < radius * 1.05
  })
}

function steepestUnder(heading: number, blooms: Bloom[]) {
  let steepest = Math.PI / 2
  for (const { centre, radius: fullRadius } of blooms) {
    const radius = fullRadius * HUGGING_SHARE
    const outward = centre.x * Math.sin(heading) + centre.z * Math.cos(heading)
    const sideways = centre.x * Math.cos(heading) - centre.z * Math.sin(heading)
    if (outward < 0.3 || Math.abs(sideways) >= radius) continue
    const reach = Math.sqrt(radius * radius - sideways * sideways)
    const away = outward - NECK_RADIUS
    const above = centre.y - PROPORTIONS.bindingHeight - 0.03
    const gap = Math.hypot(away, above)
    steepest = Math.min(steepest, Math.atan2(above, away) - Math.asin(Math.min(reach / gap, 1)))
  }
  return steepest
}

function createElevations(random: Random, blooms: Bloom[]) {
  const phase = random.between(0, FULL_TURN)
  const wanted = Array.from({ length: HEADINGS }, (_, index) => {
    const heading = (index / HEADINGS) * FULL_TURN
    const towardBack = easeBetween(-0.75, 0.8, -Math.cos(heading))
    const free = blend(FRONT_ELEVATION, BACK_ELEVATION, towardBack) + Math.sin(heading * 2 + phase) * 0.03
    return Math.min(free, steepestUnder(heading, blooms))
  })
  const around = (values: number[], index: number, reach: number) =>
    Array.from({ length: reach * 2 + 1 }, (_, step) => values[(index + step - reach + HEADINGS) % HEADINGS])
  const lowest = wanted.map((_, index) => Math.min(...around(wanted, index, 4)))
  return lowest.map((_, index) => {
    const nearby = around(lowest, index, 4)
    return nearby.reduce((sum, value) => sum + value, 0) / nearby.length
  })
}

export function createPaperCone(random: Random, heads: StemHead[], folds: FoldField): PaperCone {
  const blooms = bloomsOn(heads)
  const elevations = createElevations(random, blooms)
  const curlPhase = random.between(0, FULL_TURN)

  const elevationAt = (around: number) => {
    const place = (wrapAngle(around) / FULL_TURN) * HEADINGS
    const index = Math.floor(place)
    return blend(elevations[index % HEADINGS], elevations[(index + 1) % HEADINGS], place - index)
  }

  const openingAt = (distance: number) =>
    Math.sqrt(distance * distance + GATHER_LENGTH * GATHER_LENGTH) - GATHER_LENGTH

  const pointAt = ({ around, distance, lift, layer }: SheetPlace) => {
    const opening = openingAt(distance)
    const isSkirt = distance < 0
    const elevation = isSkirt ? SKIRT_ELEVATION : elevationAt(around)
    const softness = blend(0.012, 0.085, easeBetween(0.3, 1.5, Math.abs(distance)))
    const { slide, depth } = folds.shiftAt(around, softness)
    const slideShare = 1 - easeBetween(0.35, 1.5, Math.abs(distance)) * 0.8
    const heading = around + slide * slideShare
    const curl = Math.pow(Math.max(opening - 0.7, 0), 2) * (0.1 + 0.12 * Math.sin(around * 3 + curlPhase))
    const outward = depth * (opening + 0.07) + lift + (isSkirt ? 0 : curl)
    const rise = Math.sin(elevation) * opening + (Math.abs(distance) - opening)
    const radius = NECK_RADIUS + Math.cos(elevation) * opening + Math.sin(elevation) * outward
    const height = (isSkirt ? -1 : 1) * (rise - Math.cos(elevation) * outward)
    const point = new Vector3(Math.sin(heading) * radius, PROPORTIONS.bindingHeight + height, Math.cos(heading) * radius)
    return isSkirt ? point : yieldToBlooms(point, blooms, layer)
  }

  const perch = pointAt({ around: PERCH_AROUND, distance: PERCH_DISTANCE, lift: 0.12, layer: PERCH_LAYER })
  const perchReach = Math.hypot(perch.x, perch.z)
  perch.y = PERCH_HEIGHT
  perch.z += PERCH_FORWARD

  const raiseToPerch = (point: Vector3, around: number, belowRim: number) => {
    const beside = (wrapAngle(around - PERCH_AROUND + Math.PI) - Math.PI) * perchReach
    const share = (1 - easeBetween(0.26, 0.52, Math.abs(beside))) * (1 - easeBetween(0.1, 0.42, belowRim))
    const receding = (Math.hypot(beside, 0.02) - 0.02) * 0.4
    const calm = new Vector3(perch.x + beside, perch.y - belowRim - beside * beside * 1.1, perch.z - receding)
    return point.lerp(calm, share)
  }

  const keepBehindPerch = (point: Vector3, layer: number) => {
    const towardFront = perch.x - point.x
    const beside = Math.abs(towardFront)
    const share = (1 - (towardFront > 0 ? easeBetween(0.42, 0.62, beside) : easeBetween(0.18, 0.38, beside))) * easeBetween(1.75, 1.95, point.y)
    const furthest = perch.z - PERCH_ROOM_BEHIND - (PERCH_LAYER - 1 - layer) * 0.012 - beside * 0.4
    if (point.z > furthest) point.z = blend(point.z, furthest, share)
    return point
  }

  return { pointAt, openingAt, perch, isOverFace: (point) => isOverFace(point, blooms), raiseToPerch, keepBehindPerch }
}
