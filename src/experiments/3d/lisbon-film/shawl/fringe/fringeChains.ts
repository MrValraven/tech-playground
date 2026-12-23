import type { Air } from '../cloth/air'
import type { CapsuleTrail, Wall } from '../cloth/collisions'
import { keepOutOfSolid, keepOutOfWalls } from '../cloth/collisions'
import { TICK } from '../cloth/clothSimulation'
import { softSine } from '../cloth/softSine'
import { SIDE } from '../cloth/weave'
import { rememberValues } from '../memory'
import { CHAINS, hemRoots, innerRoots, LINK_LENGTH, LINKS } from './fringeLayout'

const VALUES_PER_CHAIN = LINKS * 3
export const TICKS_PER_STEP = 2
const STEP = TICK * TICKS_PER_STEP
const CALM = 0.993
const ROOT_STIFFNESS = 0.006
const KINSHIP = 0.022
const SILK_DRAG = 1.9

export class FringeChains {
  readonly places = new Float64Array(CHAINS * VALUES_PER_CHAIN)
  readonly earlier = new Float64Array(CHAINS * VALUES_PER_CHAIN)
  private tickCount = 0
  readonly thickness = new Float64Array(CHAINS * VALUES_PER_CHAIN).fill(0.012)

  hangFrom(grid: Float64Array) {
    const { places, earlier } = this
    for (let chain = 0; chain < CHAINS; chain++) {
      const root = hemRoots[chain]
      for (let link = 0; link < LINKS; link++) {
        const start = chain * VALUES_PER_CHAIN + link * 3
        places[start] = grid[root]
        places[start + 1] = grid[root + 1] - LINK_LENGTH * (link + 1)
        places[start + 2] = grid[root + 2]
      }
    }
    earlier.set(places)
  }

  get hasJustStepped() {
    return this.tickCount % TICKS_PER_STEP === 0
  }

  leadFor(lead: number) {
    return (lead + (this.tickCount % TICKS_PER_STEP)) / TICKS_PER_STEP
  }

  rewind() {
    this.tickCount = 0
  }

  remember() {
    const restoreValues = rememberValues(this.places, this.earlier)
    const { tickCount } = this
    return () => {
      restoreValues()
      this.tickCount = tickCount
    }
  }

  tick(grid: Float64Array, { flow, weight, liveliness, seconds }: Air) {
    this.tickCount += 1
    if (this.tickCount % TICKS_PER_STEP !== 0) return
    const { places, earlier } = this
    const square = STEP * STEP
    const drag = SILK_DRAG * STEP
    const stir = liveliness * 1.6
    for (let chain = 0; chain < CHAINS; chain++) {
      const phase = chain * 0.41 + seconds * 6.1
      const flowX = (flow.x + softSine(phase) * stir) * SILK_DRAG
      const flowY = flow.y * SILK_DRAG - weight
      const flowZ = (flow.z + softSine(phase * 0.83 + 2) * stir) * SILK_DRAG
      const start = chain * VALUES_PER_CHAIN
      for (let index = start; index < start + VALUES_PER_CHAIN; index += 3) {
        const x = places[index]
        const y = places[index + 1]
        const z = places[index + 2]
        places[index] += (x - earlier[index]) * (CALM - drag) + flowX * square
        places[index + 1] += (y - earlier[index + 1]) * (CALM - drag) + flowY * square
        places[index + 2] += (z - earlier[index + 2]) * (CALM - drag) + flowZ * square
        earlier[index] = x
        earlier[index + 1] = y
        earlier[index + 2] = z
      }
      this.tie(grid, chain, start)
    }
  }

  private tie(grid: Float64Array, chain: number, start: number) {
    const { places } = this
    const root = hemRoots[chain]
    const inner = innerRoots[chain]
    const rootX = grid[root]
    const rootY = grid[root + 1]
    const rootZ = grid[root + 2]
    const outX = rootX - grid[inner]
    const outY = rootY - grid[inner + 1]
    const outZ = rootZ - grid[inner + 2]
    const reach = LINK_LENGTH / (Math.sqrt(outX * outX + outY * outY + outZ * outZ) + 1e-9)
    places[start] += (rootX + outX * reach - places[start]) * ROOT_STIFFNESS
    places[start + 1] += (rootY + outY * reach - places[start + 1]) * ROOT_STIFFNESS
    places[start + 2] += (rootZ + outZ * reach - places[start + 2]) * ROOT_STIFFNESS
    const along = chain % SIDE
    if (along > 0 && along < SIDE - 1) {
      const before = start - VALUES_PER_CHAIN
      const after = start + VALUES_PER_CHAIN
      for (let index = 3; index < VALUES_PER_CHAIN; index++) {
        places[start + index] += ((places[before + index] + places[after + index]) / 2 - places[start + index]) * KINSHIP
      }
    }
    let fromX = rootX
    let fromY = rootY
    let fromZ = rootZ
    for (let index = start; index < start + VALUES_PER_CHAIN; index += 3) {
      const x = places[index] - fromX
      const y = places[index + 1] - fromY
      const z = places[index + 2] - fromZ
      const scale = LINK_LENGTH / (Math.sqrt(x * x + y * y + z * z) + 1e-9)
      fromX = places[index] = fromX + x * scale
      fromY = places[index + 1] = fromY + y * scale
      fromZ = places[index + 2] = fromZ + z * scale
    }
  }

  keepOut(trail: CapsuleTrail, walls: readonly Wall[], solid: readonly Wall[] = []) {
    if (!this.hasJustStepped) return
    if (trail.count > 0) trail.keepOut(this.places, this.earlier, this.thickness, 0.1)
    if (walls.length > 0) keepOutOfWalls(this.places, this.earlier, walls)
    if (solid.length > 0) keepOutOfSolid(this.places, this.earlier, solid)
  }
}
