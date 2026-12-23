import { Matrix4, Mesh, Vector3 } from 'three'
import type { Material } from 'three'
import type { Performer } from '../../cast/performer'
import { blowGusts, createAir, rememberAir } from '../cloth/air'
import { TICK } from '../cloth/clothSimulation'
import type { Wall } from '../cloth/collisions'
import { CapsuleTrail } from '../cloth/collisions'
import { NODE_COUNT, SIDE } from '../cloth/weave'
import { FringeChains } from '../fringe/fringeChains'
import { rememberAll, rememberValues } from '../memory'
import { HangingEdge } from './hangingEdge'
import { Limpness } from './limpness'
import { createParcelGeometry, flapSpot, PARCEL, settleSoftly } from './parcelGeometry'

export interface ParcelHolder extends Performer {
  hangingShare?: () => number
}

const LAPS = 4
const LAP = (SIDE - 1) / LAPS
const SETTLING_TICKS = 90
const SAG_AT_PALMS = 0.006
const noWalls: Wall[] = []
const nestSides = [
  { normal: new Vector3(0, 1, 0), reach: 0 },
  { normal: new Vector3(0, 0, -1), reach: 0.138 },
  { normal: new Vector3(1, 0, 0), reach: 0.18 },
  { normal: new Vector3(-1, 0, 0), reach: 0.18 },
]
const upright = new Vector3(0, 1, 0)

const palm = new Matrix4()
const leftPalm = new Vector3()
const rightPalm = new Vector3()
const facing = new Vector3()
const palmFacing = new Vector3()
const across = new Vector3()
const ahead = new Vector3()
const place = new Vector3()

export class Parcel {
  readonly mesh: Mesh
  readonly fringe = new FringeChains()
  readonly roots = new Float64Array(NODE_COUNT * 3)
  private readonly rest = new Float64Array(NODE_COUNT * 3)
  private readonly hem = new Float64Array(NODE_COUNT * 3)
  private readonly hanging = new HangingEdge()
  private readonly limpness: Limpness
  private readonly air = createAir()
  private readonly trail = new CapsuleTrail(24)
  private readonly nest: readonly Wall[] = nestSides.map(({ normal }) => ({ normal: normal.clone(), distance: 0, grip: 0.4 }))
  private performer: ParcelHolder | null = null
  private isPlaced = false

  constructor(wool: Material) {
    this.mesh = new Mesh(createParcelGeometry(), wool)
    this.limpness = new Limpness(this.mesh.geometry, this.hanging)
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.matrixAutoUpdate = false
    this.mesh.visible = false
    this.planHem()
  }

  holdBy(performer: ParcelHolder) {
    this.performer = performer
    this.lieFlat()
    this.isPlaced = false
    this.fringe.rewind()
    this.air.seconds = 0
  }

  lay(position: Vector3, turn: number) {
    this.performer = null
    this.lieFlat()
    this.isPlaced = false
    this.fringe.rewind()
    this.air.seconds = 0
    this.nest.forEach((wall, index) => {
      const { normal, reach } = nestSides[index]
      wall.normal.copy(normal).applyAxisAngle(upright, turn)
      wall.distance = wall.normal.dot(position) - reach
    })
    this.mesh.matrix.makeRotationY(turn).setPosition(position)
  }

  unfold(share: number) {
    this.limpness.set(share)
  }

  remember() {
    const { performer, isPlaced, mesh } = this
    const matrix = mesh.matrix.clone()
    const restoreParts = rememberAll(this.fringe.remember(), this.trail.remember(), this.hanging.remember(), this.limpness.remember(), rememberValues(this.roots), rememberAir(this.air))
    return () => {
      restoreParts()
      this.performer = performer
      this.isPlaced = isPlaced
      mesh.matrix.copy(matrix)
      mesh.matrixWorldNeedsUpdate = true
    }
  }

  middle(target: Vector3) {
    return target.set(0, PARCEL.height / 2, 0).applyMatrix4(this.mesh.matrix)
  }

  advance(ticks: number, wind: Vector3) {
    const { performer, trail, air, fringe, roots } = this
    if (performer) {
      this.followPalms(performer)
      this.hanging.follow(this.mesh.matrix, performer.hangingShare?.() ?? 0, ticks, !this.isPlaced)
      this.limpness.settle()
      trail.follow(performer.colliders, !this.isPlaced)
    } else {
      trail.count = 0
    }
    this.mesh.matrixWorldNeedsUpdate = true
    this.carryHem()
    air.seconds += ticks * TICK
    blowGusts(air, wind)
    air.flow.multiplyScalar(0.7)
    const settling = this.isPlaced ? 0 : SETTLING_TICKS
    if (!this.isPlaced) fringe.hangFrom(roots)
    this.isPlaced = true
    for (let tick = 1; tick <= ticks + settling; tick++) {
      fringe.tick(roots, air)
      trail.moveTo(Math.min(1, tick / ticks), tick <= ticks ? 1 / ticks : 0)
      fringe.keepOut(trail, performer ? noWalls : this.nest)
    }
  }

  private followPalms(performer: Performer) {
    performer.palmFrame('left', palm)
    leftPalm.setFromMatrixPosition(palm)
    facing.setFromMatrixColumn(palm, 2)
    performer.palmFrame('right', palm)
    rightPalm.setFromMatrixPosition(palm)
    facing.add(palmFacing.setFromMatrixColumn(palm, 2)).multiplyScalar(0.25)
    facing.y = Math.max(0, facing.y)
    facing.add(upright).normalize()
    across.subVectors(leftPalm, rightPalm)
    across.addScaledVector(facing, -across.dot(facing)).normalize()
    ahead.crossVectors(across, facing)
    place.addVectors(leftPalm, rightPalm).multiplyScalar(0.5).addScaledVector(facing, SAG_AT_PALMS)
    this.mesh.matrix.makeBasis(across, facing, ahead).setPosition(place)
  }

  private lieFlat() {
    this.hanging.still()
    this.limpness.settle()
  }

  private planHem() {
    for (let along = 0; along < SIDE; along++) {
      const lap = Math.min(LAPS - 1, Math.floor(along / LAP))
      const share = (along - lap * LAP) / LAP
      const passed = (lap % 2 === 0 ? share : 1 - share) * PARCEL.width
      for (let row = 0; row < 2; row++) {
        const hem = settleSoftly(flapSpot(passed, row * 0.01))
        const start = (row * SIDE + along) * 3
        this.rest[start] = hem.x
        this.rest[start + 1] = hem.y + lap * 0.0015
        this.rest[start + 2] = hem.z - lap * 0.0028
      }
    }
    for (let node = SIDE * 2; node < NODE_COUNT; node++) this.rest[node * 3 + 1] = PARCEL.height / 2
  }

  private carryHem() {
    this.limpness.bend(this.rest, this.hem)
    for (let start = 0; start < this.hem.length; start += 3) place.fromArray(this.hem, start).applyMatrix4(this.mesh.matrix).toArray(this.roots, start)
  }

  dispose() {
    this.mesh.geometry.dispose()
  }
}
