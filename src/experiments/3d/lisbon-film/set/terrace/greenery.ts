import { Color, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three'
import { placeAt } from '../../../alfama-tram/geometryKit'
import { createRandom, pickFrom, randomBetween } from '../../../alfama-tram/random'
import type { RandomSource } from '../../../alfama-tram/random'
import type { PieceTray } from './pieceTray'
import { throwClayPot, throwPaintedPot } from './pottery'
import { cord, sheet, tinted } from './shapeTools'

const FULL_TURN = Math.PI * 2
const LEAF_GREENS = ['#4f7f3a', '#5f9145', '#477436', '#6d9d50', '#3f6a31']
const BASIL_GREENS = ['#5f9a3f', '#74ad4d', '#4f8a37', '#86bb5b', '#5a9440']

const upright = new Vector3(0, 1, 0)
const fullSize = new Vector3(1, 1, 1)
const turn = new Quaternion()
const spin = new Quaternion()

function facing(place: Vector3, outward: Vector3, turnAngle: number, size = 1) {
  turn.setFromUnitVectors(upright, outward).multiply(spin.setFromAxisAngle(upright, turnAngle))
  return new Matrix4().compose(place, turn, fullSize.clone().multiplyScalar(size))
}

function geraniumLeaf(radius: number, green: string) {
  const rim = new Color(green)
  const zone = new Color(green).multiplyScalar(0.62)
  const heart = new Color(green).multiplyScalar(1.18)
  return sheet(
    24,
    3,
    (across, down, target) => {
      const angle = across * FULL_TURN
      const notch = Math.max(0, Math.cos(angle)) ** 14 * 0.72
      const reach = radius * down * (1 + 0.075 * Math.cos(angle * 9)) * (1 - notch)
      return target.set(Math.cos(angle) * reach, radius * (0.34 * down * down + 0.05 * Math.sin(angle * 9) * down), Math.sin(angle) * reach)
    },
    { color: (_, down) => (down < 0.3 ? heart : down < 0.8 ? zone : rim), isFlipped: true }
  )
}

function floret(radius: number, color: string, heart: string) {
  return sheet(
    15,
    2,
    (across, down, target) => {
      const angle = across * FULL_TURN
      const reach = radius * down * (0.5 + 0.5 * Math.abs(Math.cos(angle * 2.5)) ** 0.45)
      return target.set(Math.cos(angle) * reach, radius * 0.42 * down * (1 - down * 0.4), Math.sin(angle) * reach)
    },
    { color: (_, down) => (down < 0.3 ? heart : color), isFlipped: true }
  )
}

function onDome(random: RandomSource, lowest: number) {
  const height = randomBetween(random, lowest, 1)
  const angle = random() * FULL_TURN
  const ring = Math.sqrt(1 - height * height)
  return new Vector3(Math.cos(angle) * ring, height, Math.sin(angle) * ring)
}

interface GeraniumPlan {
  frame: Matrix4
  seed: number
  radius: number
  height: number
  petals: readonly string[]
  heart: string
}

export function growGeranium(tray: PieceTray, { frame, seed, radius, height, petals, heart }: GeraniumPlan) {
  const random = createRandom(seed)
  throwPaintedPot(tray, frame, radius, height)
  const soil = new Vector3(0, height * 0.9, 0)
  for (let leaf = 0; leaf < 92; leaf++) {
    const outward = onDome(random, -0.12)
    const depth = randomBetween(random, 0.5, 1)
    const place = outward.clone().multiply(new Vector3(radius * 1.45, radius * 1.15, radius * 1.45)).multiplyScalar(depth).add(soil)
    place.y += radius * 0.22
    if (leaf % 3 === 0) tray.add('foliage', cord([soil, soil.clone().lerp(place, 0.5).add(new Vector3(0, 0.012, 0)), place], 0.0016, { sides: 5, steps: 8, color: '#7a9a58' }), frame)
    outward.y += randomBetween(random, 0.25, 0.9)
    outward.x += randomBetween(random, -0.35, 0.35)
    outward.z += randomBetween(random, -0.35, 0.35)
    tray.add('foliage', geraniumLeaf(randomBetween(random, 0.021, 0.036), pickFrom(random, LEAF_GREENS)), frame.clone().multiply(facing(place, outward.normalize(), random() * FULL_TURN)))
  }
  for (let umbel = 0; umbel < 8; umbel++) {
    const outward = onDome(random, 0.35)
    const top = outward.clone().multiply(new Vector3(radius * 1.35, radius * 1.75, radius * 1.35)).add(soil)
    top.y += radius * 0.35
    tray.add('foliage', cord([soil, soil.clone().lerp(top, 0.55).add(new Vector3(0, 0.02, 0)), top], 0.0017, { sides: 6, steps: 12, color: '#86a566' }), frame)
    const color = pickFrom(random, petals)
    for (let bloom = 0; bloom < 19; bloom++) {
      const lean = onDome(random, -0.25)
      const place = lean.clone().multiplyScalar(0.0235).add(top)
      tray.add('petal', floret(randomBetween(random, 0.0105, 0.0135), color, heart), frame.clone().multiply(facing(place, lean, random() * FULL_TURN)))
    }
  }
}

function basilLeaf(size: number, green: string) {
  const color = new Color(green)
  const vein = color.clone().multiplyScalar(0.78)
  return sheet(
    4,
    3,
    (across, down, target) => {
      const side = across * 2 - 1
      const width = Math.sin(Math.min(1, down * 0.96 + 0.02) * Math.PI) ** 0.7 * 0.36
      return target.set(side * width * size, size * (0.16 * Math.abs(side) - 0.24 * down * down), down * size)
    },
    { color: across => (Math.abs(across - 0.5) < 0.1 ? vein : color), isFlipped: true }
  )
}

function paperCarnation(tray: PieceTray, frame: Matrix4) {
  const shades = ['#f3b3c4', '#eda0b6', '#f7c6d2', '#e893ac', '#f2b1c3']
  shades.forEach((shade, layer) => {
    const radius = 0.037 - layer * 0.0042
    const rise = 0.35 + layer * 0.42
    const color = new Color(shade)
    const edge = color.clone().lerp(new Color('#ffffff'), 0.45)
    tray.add(
      'petal',
      sheet(
        192,
        7,
        (across, down, target) => {
          const angle = across * FULL_TURN
          const ruffle = Math.sin(angle * 8 + layer * 1.3) * 0.0062 * down * down + Math.sin(angle * 17 + layer) * 0.0028 * down ** 3
          const reach = radius * down * (1 + 0.035 * Math.sin(angle * 48) * down ** 4) * Math.cos(rise * 0.62)
          return target.set(Math.cos(angle) * reach, radius * down * Math.sin(rise * 0.62) * 0.95 + ruffle + layer * 0.0015, Math.sin(angle) * reach)
        },
        { color: (_, down) => (down > 0.84 ? edge : color), isFlipped: true }
      ),
      frame
    )
  })
}

export function growFestaBasil(tray: PieceTray, frame: Matrix4) {
  const random = createRandom(613)
  const height = 0.115
  const crown = new Vector3(0, height + 0.078, 0)
  throwClayPot(tray, frame, 0.078, height)
  for (let stem = 0; stem < 9; stem++) {
    const angle = (stem / 9) * FULL_TURN
    tray.add('foliage', cord([new Vector3(0, height * 0.9, 0), new Vector3(Math.cos(angle) * 0.02, height + 0.03, Math.sin(angle) * 0.02), new Vector3(Math.cos(angle) * 0.06, height + 0.08, Math.sin(angle) * 0.06)], 0.0018, { sides: 5, steps: 8, color: '#7a9a50' }), frame)
  }
  tray.add('foliage', tinted(new SphereGeometry(0.062, 24, 16), '#2f5a22'), frame.clone().multiply(placeAt(crown.x, crown.y, crown.z)))
  for (let leaf = 0; leaf < 860; leaf++) {
    const outward = onDome(random, -0.72)
    const place = outward.clone().multiplyScalar(0.092 * randomBetween(random, 0.72, 1.03)).add(crown)
    outward.x += randomBetween(random, -0.7, 0.7)
    outward.y += randomBetween(random, 0, 0.9)
    outward.z += randomBetween(random, -0.7, 0.7)
    tray.add('foliage', basilLeaf(randomBetween(random, 0.0125, 0.0205), pickFrom(random, BASIL_GREENS)), frame.clone().multiply(facing(place, outward.normalize(), random() * FULL_TURN)))
  }
  const bloom = new Vector3(-0.022, crown.y + 0.148, -0.03)
  tray.add('foliage', cord([crown, crown.clone().lerp(bloom, 0.5), bloom], 0.0017, { sides: 6, steps: 10, color: '#4f7f46' }), frame)
  tray.add('foliage', sheet(12, 4, (across, down, target) => target.set(Math.cos(across * FULL_TURN) * (0.004 + down * 0.005), down * 0.016, Math.sin(across * FULL_TURN) * (0.004 + down * 0.005)), { color: '#4f7f46', isFlipped: true }), frame.clone().multiply(placeAt(bloom.x, bloom.y - 0.012, bloom.z)))
  paperCarnation(tray, frame.clone().multiply(facing(bloom, new Vector3(-0.18, 1, -0.5).normalize(), 0)))
}
