import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { PROPORTIONS } from '../arranging/proportions'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { Rgb } from '../engine/colour'
import type { SolidPart } from '../engine/flowerModel'
import type { Random } from '../engine/random'
import { blend, clampShare, easeBetween, gridGeometry, weldSeamNormals } from './surfaceGrid'
import type { StemHead } from './wrapping'

const FULL_SIDES = 7
const SLENDER_SIDES = 5
const RINGS_ABOVE = 8
const BUNDLE_RADIUS = 0.115
const FOOT_RADIUS = 0.32
const SPIRAL_TURN = 1.85
const GREENS = [rgb('#5f7d3f'), rgb('#74914c'), rgb('#4f7040'), rgb('#86a05a'), rgb('#698548')]
const JOINT_LENGTH = 0.13
const JOINT_TIP_RADIUS = 0.004
const TWIG = rgb('#86694f')
const NEUTRAL_GREEN = rgb('#6f8553')
const BARK = rgb('#8d6a4d')
const CUT_FLESH = rgb('#dfe6b8')
const CUT_RIND = rgb('#9db56f')

interface StemPath {
  pointAt: (progress: number) => Vector3
  knots: number[]
  radius: number
  sides: number
  tipRadius: number
  isJoiningSprig: boolean
  isWoody: boolean
}

function hermite(start: Vector3, startPull: Vector3, end: Vector3, endPull: Vector3, share: number) {
  const squared = share * share
  const cubed = squared * share
  return new Vector3()
    .addScaledVector(start, 2 * cubed - 3 * squared + 1)
    .addScaledVector(startPull, cubed - 2 * squared + share)
    .addScaledVector(end, -2 * cubed + 3 * squared)
    .addScaledVector(endPull, cubed - squared)
}

function planStem(head: StemHead, index: number, count: number, random: Random): StemPath {
  const heading = Math.atan2(head.point.x, head.point.z)
  const crowding = Math.sqrt((index + 0.5) / count)
  const crossing = heading + SPIRAL_TURN * 0.5
  const waist = new Vector3(
    Math.sin(crossing) * BUNDLE_RADIUS * crowding,
    PROPORTIONS.bindingHeight,
    Math.cos(crossing) * BUNDLE_RADIUS * crowding,
  )
  const exit = heading + Math.PI * 0.5 + SPIRAL_TURN * 0.5 + random.around(0, 0.42)
  const radius = 0.006 + head.thickness * 0.72
  const footReach = FOOT_RADIUS * blend(0.42, 1.04, crowding) * random.around(1, 0.13)
  const foot = new Vector3(Math.sin(exit) * footReach, radius + random.between(0, 0.02), Math.cos(exit) * footReach)
  const lower = foot.clone().sub(waist)
  const upper = waist.clone().sub(head.point)
  const waistPull = new Vector3(lower.x * 0.7, lower.y, lower.z * 0.7)
  const headPull = head.direction.clone().multiplyScalar(-upper.length() * 0.95)
  const bow = new Vector3(random.around(0, 0.2), 0, random.around(0, 0.2)).add(lower)
  return {
    pointAt: (progress) => {
      if (progress < 0) return head.point.clone().addScaledVector(head.direction, -progress)
      return progress < 1
        ? hermite(head.point, headPull, waist, waistPull, progress)
        : hermite(waist, waistPull, foot, bow, progress - 1)
    },
    knots: [random.between(1.3, 1.5), random.between(1.62, 1.86)],
    radius,
    tipRadius: head.radius === undefined ? 0.0135 : radius * 0.8,
    isJoiningSprig: head.radius === undefined,
    sides: head.thickness < 0.018 ? SLENDER_SIDES : FULL_SIDES,
    isWoody: head.thickness < 0.018 && random.next() < 0.6,
  }
}

function stemProgress({ knots, isJoiningSprig }: StemPath) {
  const above = Array.from({ length: RINGS_ABOVE }, (_, ring) => ring / RINGS_ABOVE)
  const below = [1, 1.16, ...knots.flatMap((knot) => [knot - 0.022, knot, knot + 0.03]), 2]
  const joint = isJoiningSprig ? [-JOINT_LENGTH] : []
  return [...joint, ...above, ...below].sort((first, second) => first - second)
}

function buildStem(path: StemPath, random: Random): SolidPart[] {
  const { sides } = path
  const levels = stemProgress(path)
  const foot = path.pointAt(2)
  const footAhead = foot.clone().sub(path.pointAt(1.97)).normalize()
  const outward = new Vector3(foot.x, 0, foot.z)
    .normalize()
    .applyAxisAngle(new Vector3(0, 1, 0), random.around(0, 0.7))
  const cutNormal = footAhead.clone().multiplyScalar(0.62).add(outward.multiplyScalar(random.between(0.55, 0.85))).normalize()
  const taper = random.between(0.86, 1)

  const ringPoint = (level: number, side: number) => {
    const progress = levels[level]
    const centre = path.pointAt(progress)
    const ahead = path.pointAt(progress + 0.01).sub(path.pointAt(progress - 0.01)).normalize()
    const across = new Vector3(1, 0, 0).addScaledVector(ahead, -ahead.x).normalize()
    const over = new Vector3().crossVectors(ahead, across)
    const angle = (side / sides) * Math.PI * 2
    const swelling = path.knots.some((knot) => Math.abs(knot - progress) < 0.001) ? 1.28 : 1
    const fullRadius = path.radius * blend(taper, 1, clampShare(progress / 2)) * swelling
    const radius =
      progress < 0 ? JOINT_TIP_RADIUS : blend(path.tipRadius, fullRadius, easeBetween(0, 0.6, progress))
    const point = centre
      .addScaledVector(across, Math.cos(angle) * radius)
      .addScaledVector(over, Math.sin(angle) * radius)
    if (level === levels.length - 1) {
      point.addScaledVector(ahead, -point.clone().sub(foot).dot(cutNormal) / ahead.dot(cutNormal))
    }
    return point
  }

  const skinGeometry = weldSeamNormals(
    gridGeometry(sides, levels.length - 1, (side, level) => ({
      point: ringPoint(level, side),
      u: side / sides,
      v: levels[level],
    })),
    sides,
    levels.length - 1,
  )
  const fresh = varyRgb(random.pick(GREENS), random, 0.16)
  const green = path.isWoody ? mixRgb(fresh, BARK, random.between(0.45, 0.85)) : fresh
  const footTone = mixRgb(green, rgb('#a9bb77'), random.between(0.2, 0.5))
  const knotTone = mixRgb(green, rgb('#8c6b46'), random.between(0.15, 0.4))
  const skinColour = (_position: Vector3, _normal: Vector3, _u: number, progress: number): Rgb => {
    if (path.knots.some((knot) => Math.abs(knot - progress) < 0.001)) return knotTone
    const tipTone = path.isWoody ? TWIG : NEUTRAL_GREEN
    return mixRgb(mixRgb(tipTone, green, easeBetween(0.05, 0.6, progress)), footTone, clampShare(progress - 1))
  }
  const last = levels.length - 1
  const facePositions = [foot.x, foot.y, foot.z]
  const faceNormals = [cutNormal.x, cutNormal.y, cutNormal.z]
  const faceUvs = [0, 0]
  const faceIndices: number[] = []
  for (const reach of [0.78, 1]) {
    for (let side = 0; side < sides; side++) {
      const point = foot.clone().lerp(ringPoint(last, side), reach)
      facePositions.push(point.x, point.y, point.z)
      faceNormals.push(cutNormal.x, cutNormal.y, cutNormal.z)
      faceUvs.push(0, reach)
    }
  }
  for (let side = 0; side < sides; side++) {
    const inner = 1 + side
    const innerNext = 1 + ((side + 1) % sides)
    faceIndices.push(0, inner, innerNext, inner, inner + sides, innerNext, innerNext, inner + sides, innerNext + sides)
  }
  const face = new BufferGeometry()
  face.setAttribute('position', new BufferAttribute(new Float32Array(facePositions), 3))
  face.setAttribute('normal', new BufferAttribute(new Float32Array(faceNormals), 3))
  face.setAttribute('uv', new BufferAttribute(new Float32Array(faceUvs), 2))
  face.setIndex(faceIndices)
  return [
    { geometry: skinGeometry, colour: skinColour, finish: 'stem', translucency: 0.12, gloss: 0.42, sheen: 0.25 },
    {
      geometry: face,
      colour: (_position, _normal, _u, reach) => (reach > 0.9 ? CUT_RIND : CUT_FLESH),
      finish: 'plain',
      translucency: 0.3,
      gloss: 0.35,
      sheen: 0.1,
    },
  ]
}

export function buildStems(random: Random, heads: StemHead[]): SolidPart[] {
  return heads.flatMap((head, index) => buildStem(planStem(head, index, heads.length, random), random))
}
