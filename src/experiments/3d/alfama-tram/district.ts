import { BoxGeometry, Matrix4, Quaternion, Vector3 } from 'three'
import type { FinishName } from './finishes'
import { createPartCollector, createPieceCollector, placeAt, within } from './geometryKit'
import type { PartCollector, PieceCollector } from './geometryKit'
import type { PieceName } from './pieces'
import { createRandom, pickFrom, randomBetween } from './random'
import type { RandomSource } from './random'

export interface LaundryLine {
  start: Vector3
  end: Vector3
  drop: number
}

export interface Lantern {
  position: Vector3
  isRealLight: boolean
}

export interface District {
  random: RandomSource
  parts: PartCollector<FinishName>
  pieces: PieceCollector<PieceName>
  laundryLines: LaundryLine[]
  lanterns: Lantern[]
  floodlights: Vector3[]
  flags: Vector3[]
}

export function createDistrict(seed: number): District {
  return {
    random: createRandom(seed),
    parts: createPartCollector<FinishName>(),
    pieces: createPieceCollector<PieceName>(),
    laundryLines: [],
    lanterns: [],
    floodlights: [],
    flags: [],
  }
}

export const GREEN_FOLIAGE = ['#3f6b2c', '#527f36', '#6b9440', '#315a2a', '#7da34c'] as const
export const BOUGAINVILLEA = ['#c2186c', '#d9308a', '#a3155e', '#e04f9b', '#b81f7b'] as const
export const GERANIUM = ['#d3272b', '#e2473d', '#f07a8c', '#c91f3c'] as const

const leafPosition = new Vector3()
const leafScale = new Vector3()
const leafTurn = new Quaternion()
const outward = new Vector3()
const upright = new Vector3(0, 1, 0)

interface FoliageOptions {
  center: Vector3
  reach: Vector3
  count: number
  colors: readonly string[]
  leafSize: number
  hollowness?: number
}

export function growFoliage(
  { pieces, random }: District,
  { center, reach, count, colors, leafSize, hollowness = 0.55 }: FoliageOptions
) {
  for (let leaf = 0; leaf < count; leaf++) {
    const height = randomBetween(random, -1, 1)
    const angle = random() * Math.PI * 2
    const ringRadius = Math.sqrt(1 - height * height)
    outward.set(Math.cos(angle) * ringRadius, height, Math.sin(angle) * ringRadius)
    const depth = randomBetween(random, hollowness, 1) * randomBetween(random, 0.86, 1.08)
    leafPosition.copy(outward).multiplyScalar(depth).multiply(reach).add(center)
    outward.x += randomBetween(random, -0.7, 0.7)
    outward.y += randomBetween(random, -0.3, 0.9)
    outward.z += randomBetween(random, -0.7, 0.7)
    leafTurn.setFromUnitVectors(upright, outward.normalize())
    const size = leafSize * randomBetween(random, 0.7, 1.3)
    leafScale.set(size * 1.25, size, size)
    const matrix = new Matrix4().compose(leafPosition, leafTurn, leafScale)
    pieces.place('leaf', matrix.multiply(new Matrix4().makeRotationY(random() * Math.PI)), pickFrom(random, colors))
  }
}

export function placeFlowerPot(district: District, frame: Matrix4, local: Vector3, blossoms: readonly string[]) {
  const { pieces, random } = district
  const potFrame = within(frame, placeAt(local.x, local.y, local.z))
  pieces.place('flowerPot', potFrame)
  const crown = new Vector3(0, 0.38, 0).applyMatrix4(potFrame)
  const spread = randomBetween(random, 0.17, 0.25)
  growFoliage(district, {
    center: crown,
    reach: new Vector3(spread, spread * 0.95, spread),
    count: 26,
    colors: GREEN_FOLIAGE,
    leafSize: 0.13,
  })
  growFoliage(district, {
    center: crown.clone().add(new Vector3(0, 0.05, 0)),
    reach: new Vector3(spread * 1.05, spread, spread * 1.05),
    count: 20,
    colors: blossoms,
    leafSize: 0.1,
    hollowness: 0.85,
  })
}

const railingDirection = new Vector3()

export function buildRailing(district: District, start: Vector3, end: Vector3, height: number, hasRings = true) {
  const { parts, pieces } = district
  railingDirection.copy(end).sub(start)
  const rise = railingDirection.y
  const run = Math.hypot(railingDirection.x, railingDirection.z)
  const turn = Math.atan2(-railingDirection.z, railingDirection.x)
  const length = Math.hypot(run, rise)
  const middle = start.clone().add(end).multiplyScalar(0.5)
  const incline = new Matrix4().makeRotationZ(Math.atan2(rise, run))
  const railFrame = within(placeAt(middle.x, middle.y, middle.z, turn), incline)
  const rails: [number, number][] = hasRings
    ? [
        [height, 0.05],
        [height - 0.13, 0.024],
        [0.06, 0.03],
      ]
    : [
        [height, 0.05],
        [0.08, 0.03],
      ]
  for (const [railHeight, thickness] of rails) {
    parts.add('iron', railBar(length, thickness, railHeight), { frame: railFrame })
  }
  const count = Math.max(2, Math.round(run / 0.125))
  for (let baluster = 0; baluster <= count; baluster++) {
    const share = baluster / count
    const position = start.clone().lerp(end, share)
    pieces.place('baluster', placeAt(position.x, position.y, position.z).scale(new Vector3(1, height, 1)))
    if (!hasRings || baluster === count) continue
    const ringSpot = start.clone().lerp(end, share + 0.5 / count)
    pieces.place('ironRing', placeAt(ringSpot.x, ringSpot.y + height - 0.065, ringSpot.z, turn))
  }
}

function railBar(length: number, thickness: number, height: number) {
  return new BoxGeometry(length, thickness, thickness * 1.3).translate(0, height, 0)
}

export function hangLantern({ pieces, lanterns }: District, frame: Matrix4, local: Vector3, isRealLight = false) {
  const lanternFrame = within(frame, placeAt(local.x, local.y, local.z))
  pieces.place('lanternIron', lanternFrame)
  pieces.place('lanternGlass', lanternFrame)
  lanterns.push({ position: new Vector3(0, -0.1, 0.48).applyMatrix4(lanternFrame), isRealLight })
}
