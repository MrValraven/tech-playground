import { Vector3 } from 'three'
import { groundHeight } from '../../../alfama-tram/terrain'
import { blowGusts, blowOver, createAir, rememberAir } from '../cloth/air'
import { createClothSimulation, TICK } from '../cloth/clothSimulation'
import type { Capsule, Wall } from '../cloth/collisions'
import { CapsuleTrail, keepOutOfSolid, keepOutOfWalls } from '../cloth/collisions'
import { SIDE, weaveCloth } from '../cloth/weave'
import { FringeChains } from '../fringe/fringeChains'
import { rememberAll, rememberFields, rememberVectors } from '../memory'
import type { FlightPath } from './flight'
import { createManner, Flight } from './flight'
import type { Grip } from './grips'
import { carryNodes, cornerNodes, middleOf, setFreedom } from './grips'
import type { SettledShapes } from './rehearsals'
import { rehearseSheet } from './rehearsals'
import { Settling } from './settling'

export type Corner = 'left' | 'right'
type Stage = 'hanging' | 'flying' | 'snagged' | 'settling'

const BEND = 0.09
const MOST_CAPSULES = 24
const NEAR_ENOUGH = 2.5
const PEG_SPACING = 0.04
const DRIFT_LAG = 0.7
const snagNodes = [
  [1, 1],
  [2, 1],
  [1, 2],
  [2, 2],
] as const

const middle = new Vector3()
const start = new Vector3()
const origin = new Vector3()
const breeze = new Vector3(-0.9, 0, -0.5)

export class Sheet {
  readonly cloth = createClothSimulation(weaveCloth())
  readonly fringe = new FringeChains()
  readonly air = createAir()
  readonly wind = new Vector3().copy(breeze)
  readonly manner = createManner()
  readonly trail = new CapsuleTrail(MOST_CAPSULES)
  private readonly flight = new Flight()
  private readonly settling = new Settling()
  private readonly floor: Wall = { normal: new Vector3(0, 1, 0), distance: -100, grip: 0.12 }
  private readonly noWalls: Wall[] = []
  private readonly floorOnly = [this.floor]
  private readonly thickness = new Float64Array(this.cloth.places.length).fill(0.014)
  private readonly grips: Record<Corner, Grip> = {
    left: { nodes: cornerNodes.left, spot: new Vector3(), isHolding: false },
    right: { nodes: cornerNodes.right, spot: new Vector3(), isHolding: false },
  }
  private readonly snag: Grip = { nodes: snagNodes, spot: new Vector3(), isHolding: false }
  private stage: Stage = 'hanging'
  private isPlaced = false
  private readonly shapes: SettledShapes

  constructor() {
    this.shapes = rehearseSheet(this)
    this.reset()
  }

  reset() {
    this.stage = 'hanging'
    this.isPlaced = false
    this.wind.copy(breeze)
    this.air.seconds = 0
    this.trail.count = 0
    this.cloth.rewind()
    this.fringe.rewind()
    Object.assign(this.manner, createManner())
    this.letGo()
  }

  remember() {
    const { cloth, fringe, air, trail, flight, settling, wind, manner, floor, stage, isPlaced } = this
    const { left, right } = this.grips
    const restoreParts = rememberAll(
      ...[cloth, fringe, trail, flight, settling].map(part => part.remember()),
      ...[manner, floor, left, right, this.snag].map(part => rememberFields(part)),
      rememberVectors(wind, left.spot, right.spot, this.snag.spot),
      rememberAir(air)
    )
    return () => {
      restoreParts()
      this.stage = stage
      this.isPlaced = isPlaced
    }
  }

  holdLine(left: Vector3, right: Vector3) {
    this.letGo()
    this.stage = 'hanging'
    this.grips.left.spot.copy(left)
    this.grips.right.spot.copy(right)
    this.hold('left')
    this.hold('right')
    this.isPlaced = true
  }

  hangBetween(left: Vector3, right: Vector3) {
    this.holdLine(left, right)
    origin.copy(left).add(right).multiplyScalar(0.5)
    this.shapes.hanging(this.cloth, this.fringe, origin, Math.atan2(left.z - right.z, right.x - left.x))
  }

  holdCorner(corner: Corner, spot: Vector3) {
    this.grips[corner].spot.copy(spot)
  }

  release(corner: Corner) {
    if (this.snag.isHolding) {
      this.letGo()
    } else {
      this.grips[corner].isHolding = false
      setFreedom(this.cloth, this.grips[corner].nodes, 1)
    }
    if (this.grips.left.isHolding || this.grips.right.isHolding) return
    this.driftAway()
  }

  private driftAway() {
    const { places, earlier } = this.cloth
    const from = middleOf(places, new Vector3())
    const speed = middleOf(earlier, new Vector3()).sub(from).divideScalar(-TICK).clampLength(0, 4)
    const drift = new Vector3().copy(this.wind).multiplyScalar(0.7)
    this.stage = 'flying'
    this.flight.begin((seconds, target) => {
      const eased = 1 - Math.exp(-seconds / DRIFT_LAG)
      target.copy(from).addScaledVector(speed, eased * DRIFT_LAG).addScaledVector(drift, seconds - eased * DRIFT_LAG)
      target.y += Math.sin(seconds * 1.7) * 0.16 * eased
      return target
    }, true)
  }

  flyAlong(path: FlightPath) {
    path(0, start)
    const isFlying = this.isPlaced && middleOf(this.cloth.places, middle).distanceTo(start) < NEAR_ENOUGH
    if (!isFlying || this.stage !== 'flying') this.letGo()
    this.stage = 'flying'
    this.flight.begin(path, isFlying)
    if (!isFlying) this.shapes.flying(this.cloth, this.fringe, start, Math.atan2(this.flight.travel.z, -this.flight.travel.x))
    this.isPlaced = true
  }

  takeOff(path: FlightPath) {
    this.letGo()
    this.stage = 'flying'
    this.flight.begin(path, false)
    this.isPlaced = true
  }

  snagAt(point: Vector3) {
    this.catchOn(point)
    this.isPlaced = false
  }

  catchOn(point: Vector3) {
    this.letGo()
    this.stage = 'snagged'
    this.snag.spot.copy(point)
    this.snag.isHolding = true
    setFreedom(this.cloth, snagNodes, 0)
    this.isPlaced = true
  }

  settleOver(centre: Vector3, outward: Vector3) {
    this.letGo()
    this.stage = 'settling'
    this.settling.begin(centre, outward)
    this.settling.spread(this.cloth)
    this.fringe.hangFrom(this.cloth.places)
    this.isPlaced = true
  }

  advance(ticks: number, capsules: readonly Capsule[]) {
    const { cloth, fringe, air, trail } = this
    const span = ticks * TICK
    if (this.stage === 'snagged' && !this.isPlaced) {
      this.shapes.snagged(cloth, fringe, this.snag.spot, Math.atan2(this.wind.z, -this.wind.x))
      this.isPlaced = true
    }
    air.seconds += span
    trail.follow(capsules, trail.count !== capsules.length)
    this.steer(span)
    const walls = this.stage === 'hanging' || this.stage === 'snagged' ? this.floorOnly : this.noWalls
    const solid = this.stage === 'settling' ? this.settling.nose.faces : this.noWalls
    for (let tick = 1; tick <= ticks; tick++) {
      cloth.tick(BEND)
      if (this.stage === 'settling') this.settling.cling(cloth)
      else this.holdOn()
      if (trail.count > 0) {
        trail.moveTo(tick / ticks, 1 / ticks)
        trail.keepOut(cloth.places, cloth.earlier, this.thickness, 0.08)
      }
      keepOutOfWalls(cloth.places, cloth.earlier, walls)
      if (solid.length > 0) keepOutOfSolid(cloth.places, cloth.earlier, solid)
      fringe.tick(cloth.places, air)
      fringe.keepOut(trail, walls, solid)
    }
  }

  private steer(span: number) {
    const { cloth, air, wind } = this
    if (this.stage === 'flying') return this.flight.steer(cloth, air, this.manner, span)
    if (this.stage === 'settling') return this.settling.steer(cloth, air, span)
    blowGusts(air, wind)
    air.weight = 9.81
    blowOver(cloth, air)
    middleOf(cloth.places, middle)
    const ground = groundHeight(middle.x, middle.z)
    this.floor.distance = ground < middle.y ? ground : -100
  }

  private hold(corner: Corner) {
    this.grips[corner].isHolding = true
    setFreedom(this.cloth, this.grips[corner].nodes, 0)
  }

  private holdOn() {
    const { cloth, snag } = this
    const { left, right } = this.grips
    if (snag.isHolding) return this.gather()
    const span = Math.hypot(right.spot.x - left.spot.x, right.spot.z - left.spot.z) || 1
    const acrossX = (right.spot.x - left.spot.x) / span
    const acrossZ = (right.spot.z - left.spot.z) / span
    if (left.isHolding) carryNodes(cloth, left, acrossX, acrossZ, PEG_SPACING)
    if (right.isHolding) carryNodes(cloth, right, -acrossX, -acrossZ, PEG_SPACING)
  }

  private gather() {
    const { places, earlier } = this.cloth
    snagNodes.forEach(([column, row], index) => {
      const node = (row * SIDE + column) * 3
      earlier[node] = places[node] = this.snag.spot.x + (index % 2) * 0.012
      earlier[node + 1] = places[node + 1] = this.snag.spot.y - Math.floor(index / 2) * 0.012
      earlier[node + 2] = places[node + 2] = this.snag.spot.z + (index % 3) * 0.008
    })
  }

  private letGo() {
    this.cloth.freedom.fill(1)
    this.grips.left.isHolding = this.grips.right.isHolding = this.snag.isHolding = false
    this.flight.end()
  }
}
