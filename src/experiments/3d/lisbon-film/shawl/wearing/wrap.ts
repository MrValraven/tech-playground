import { Matrix4, Vector3 } from 'three'
import type { Performer } from '../../cast/performer'
import { blowGusts, blowOver, createAir, rememberAir } from '../cloth/air'
import { createClothSimulation, TICK } from '../cloth/clothSimulation'
import type { Capsule, Wall } from '../cloth/collisions'
import { CapsuleTrail } from '../cloth/collisions'
import { NODE_COUNT, SIDE } from '../cloth/weave'
import { FringeChains } from '../fringe/fringeChains'
import { rememberAll, rememberValues } from '../memory'
import { clothed } from './bodyOutlines'
import { BodyShell } from './bodyShell'
import { CoveredLimbs } from './limbs'
import { foldHems, foldTogether } from './foldedLayers'
import { SkirtGuard } from './skirtGuard'
import { drapedCollar, foldSlots, HELD_AT, holdOn, spreadFromCollar, wornWeave } from './wornPlan'

const BEND = 0.01
const SETTLING_STEPS = 150
const RAISING_STEPS = 32
const RELAXING_STEPS = 44
const noWalls: Wall[] = []
const MIDDLE = (SIDE - 1) / 2

const softBreeze = new Vector3(-0.5, 0, -0.3)
const spot = new Vector3()
const turned = new Vector3()

interface WornShape {
  values: Float64Array[]
}

export class Wrap {
  readonly cloth = createClothSimulation(wornWeave)
  readonly fringe = new FringeChains()
  readonly air = createAir()
  readonly roots = new Float64Array(NODE_COUNT * 3)
  share = 1
  obstacles: readonly Capsule[] = []
  private readonly trail = new CapsuleTrail(24)
  private readonly others = new CapsuleTrail(24)
  private readonly frame = new Matrix4()
  private readonly inverse = new Matrix4()
  private readonly holds = new Float64Array(SIDE * 3)
  private readonly holdsBefore = new Float64Array(SIDE * 3)
  private readonly thickness = new Float64Array(this.cloth.places.length)
  private readonly kept = new Map<string, WornShape>()
  private performer: Performer | null = null
  private dressed: Performer | null = null
  private shell: BodyShell | null = null
  private skirt: SkirtGuard | null = null
  private limbs: CoveredLimbs | null = null
  private isPlaced = false

  constructor() {
    for (let slot = 0; slot < wornWeave.count; slot++) {
      const isRightSide = wornWeave.columns[slot] + wornWeave.rows[slot] > SIDE - 1
      this.thickness.fill(isRightSide ? 0.004 : 0.012, slot * 3, slot * 3 + 3)
    }
  }

  begin(performer: Performer, share: number) {
    if (this.dressed !== performer) {
      this.dressed = performer
      this.shell = new BodyShell(performer.physique, clothed)
      this.skirt = new SkirtGuard(performer)
      this.limbs = new CoveredLimbs(performer)
    }
    this.performer = performer
    this.share = share
    this.isPlaced = false
    this.air.seconds = 0
  }

  reset() {
    this.performer = null
    this.isPlaced = false
    this.share = 1
    this.cloth.rewind()
    this.fringe.rewind()
  }

  remember() {
    const { cloth, fringe, trail, others, performer, dressed, shell, skirt, limbs, isPlaced, share, obstacles } = this
    const restoreParts = rememberAll(
      ...[cloth, fringe, trail, others, ...(shell ? [shell] : []), ...(skirt ? [skirt] : [])].map(part => part.remember()),
      rememberValues(this.holds, this.roots),
      rememberAir(this.air)
    )
    return () => {
      Object.assign(this, { performer, dressed, shell, skirt, limbs, isPlaced, share, obstacles })
      restoreParts()
    }
  }

  isWornBy(performer: Performer) {
    return this.performer === performer
  }

  heldSpot(side: 'left' | 'right', target: Vector3) {
    const start = foldSlots[side === 'left' ? MIDDLE - HELD_AT : MIDDLE + HELD_AT] * 3
    return target.fromArray(this.cloth.places, start)
  }

  advance(ticks: number, wind: Vector3) {
    if (!this.performer) return
    if (!this.isPlaced) this.place(this.performer, wind)
    this.follow(this.performer, 1, false)
    this.play(ticks, wind)
  }

  private play(ticks: number, wind: Vector3) {
    const { cloth, fringe, air, trail, others, roots } = this
    air.seconds += ticks * TICK
    blowGusts(air, wind)
    air.flow.multiplyScalar(0.6)
    air.weight = 9.81
    blowOver(cloth, air)
    for (let tick = 1; tick <= ticks; tick++) {
      cloth.tick(BEND)
      trail.moveTo(tick / ticks, 1 / ticks)
      trail.keepOut(cloth.places, cloth.earlier, this.thickness, 0.22)
      if (others.count > 0) {
        others.moveTo(tick / ticks, 1 / ticks)
        others.keepOut(cloth.places, cloth.earlier, this.thickness, 0.05)
      }
      this.shell?.keepOut(cloth.places, cloth.earlier, this.thickness, tick / ticks, 1 / ticks, 0.12)
      this.holdCollar(tick / ticks)
      foldHems(cloth, roots)
      fringe.tick(roots, air)
      fringe.keepOut(trail, noWalls)
      this.skirt?.keepOut(fringe, tick / ticks, 1 / ticks)
    }
  }

  private holdCollar(progress: number) {
    const { holds, holdsBefore, share } = this
    const { places } = this.cloth
    for (let index = 0; index < SIDE; index++) {
      const strength = holdOn(index, share)
      if (strength === 0) continue
      const start = foldSlots[index] * 3
      for (let axis = 0; axis < 3; axis++) {
        const place = index * 3 + axis
        const wanted = holdsBefore[place] + (holds[place] - holdsBefore[place]) * progress
        places[start + axis] += (wanted - places[start + axis]) * strength
      }
    }
  }

  private follow(performer: Performer, raisedShare: number, isFirst: boolean) {
    const { frame, holds, holdsBefore, trail, share } = this
    performer.chestFrame(frame)
    this.shell?.follow(frame, isFirst)
    this.skirt?.follow(isFirst)
    if (this.limbs) trail.follow(this.limbs.pose(frame, raisedShare), isFirst)
    this.others.follow(this.obstacles, isFirst || this.others.count !== this.obstacles.length)
    holdsBefore.set(holds)
    for (let index = 0; index < SIDE; index++) {
      drapedCollar(index, performer.physique.scale, share, spot).applyMatrix4(frame).toArray(holds, index * 3)
    }
    if (isFirst) holdsBefore.set(holds)
  }

  private place(performer: Performer, wind: Vector3) {
    this.isPlaced = true
    this.cloth.rewind()
    this.fringe.rewind()
    const { cloth, fringe, frame, inverse, kept } = this
    const isHeld = this.share < 0.5
    const name = `${performer.physique.scale} ${isHeld}`
    this.follow(performer, 0, true)
    const moving = [cloth.places, cloth.earlier, fringe.places, fringe.earlier]
    const shape = kept.get(name)
    if (shape) {
      shape.values.forEach((values, index) => carry(values, moving[index], frame))
      this.raiseArms(performer, wind)
      return
    }
    for (let slot = 0; slot < wornWeave.count; slot++) {
      if (isHeld) hangFromHands(slot, performer.physique.scale, spot)
      else spreadFromCollar(slot, performer.physique.scale, spot)
      spot.applyMatrix4(frame).toArray(cloth.places, slot * 3)
    }
    cloth.rest()
    foldTogether(cloth, this.roots, 0)
    fringe.hangFrom(this.roots)
    for (let step = 0; step < SETTLING_STEPS; step++) {
      if (step < 40) cloth.rest()
      this.play(5, softBreeze)
    }
    inverse.copy(frame).invert()
    kept.set(name, { values: moving.map(values => carry(values, new Float64Array(values.length), inverse)) })
    this.raiseArms(performer, wind)
  }

  private raiseArms(performer: Performer, wind: Vector3) {
    this.air.seconds = 0
    for (let step = 1; step <= RELAXING_STEPS; step++) {
      this.follow(performer, Math.min(1, step / RAISING_STEPS), false)
      this.play(5, wind)
    }
  }
}

function hangFromHands(slot: number, scale: number, target: Vector3) {
  const along = (wornWeave.columns[slot] + wornWeave.rows[slot]) / 2
  const low = Math.floor(along)
  drapedCollar(low, scale, 0, target)
  if (along > low) target.add(drapedCollar(low + 1, scale, 0, turned)).multiplyScalar(0.5)
  target.y -= ((wornWeave.rows[slot] - wornWeave.columns[slot]) * 1.35) / (SIDE - 1) / Math.SQRT2
  return target
}

function carry(from: Float64Array, to: Float64Array, matrix: Matrix4) {
  for (let start = 0; start < from.length; start += 3) turned.fromArray(from, start).applyMatrix4(matrix).toArray(to, start)
  return to
}
