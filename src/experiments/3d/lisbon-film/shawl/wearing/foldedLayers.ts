import type { ClothSimulation } from '../cloth/clothSimulation'
import { NODE_COUNT, SIDE } from '../cloth/weave'
import { hemRoots, innerRoots } from '../fringe/fringeLayout'
import { wornWeave } from './wornPlan'

const LAYER_GAP = 0.006
const SHORTER = 0.3

const twinSlots = new Int32Array(NODE_COUNT)
for (let row = 0; row < SIDE; row++) {
  for (let column = 0; column < SIDE; column++) {
    twinSlots[row * SIDE + column] = wornWeave.slots[Math.max(row, column) * SIDE + Math.min(row, column)] * 3
  }
}

const hemPlaces = new Int32Array([...new Set([...hemRoots, ...innerRoots])])

export function foldHems({ places }: ClothSimulation, grid: Float64Array) {
  for (let index = 0; index < hemPlaces.length; index++) {
    const start = hemPlaces[index]
    const from = twinSlots[start / 3]
    grid[start] = places[from]
    grid[start + 1] = places[from + 1]
    grid[start + 2] = places[from + 2]
  }
}

export function foldTogether({ places, earlier, weave }: ClothSimulation, grid: Float64Array, lead: number) {
  const { neighbours } = weave
  for (let node = 0; node < NODE_COUNT; node++) {
    const from = twinSlots[node]
    const start = node * 3
    for (let axis = 0; axis < 3; axis++) grid[start + axis] = places[from + axis] + (places[from + axis] - earlier[from + axis]) * lead
    const isOuterLayer = node % SIDE > Math.floor(node / SIDE)
    if (!isOuterLayer) continue
    const around = (from / 3) * 4
    const left = neighbours[around]
    const right = neighbours[around + 1]
    const above = neighbours[around + 2]
    const below = neighbours[around + 3]
    const acrossX = places[right] - places[left]
    const acrossY = places[right + 1] - places[left + 1]
    const acrossZ = places[right + 2] - places[left + 2]
    const downX = places[below] - places[above]
    const downY = places[below + 1] - places[above + 1]
    const downZ = places[below + 2] - places[above + 2]
    const x = acrossY * downZ - acrossZ * downY
    const y = acrossZ * downX - acrossX * downZ
    const z = acrossX * downY - acrossY * downX
    const gap = LAYER_GAP / (Math.sqrt(x * x + y * y + z * z) + 1e-12)
    grid[start] += x * gap + (places[right] - places[left] + places[above] - places[below]) * 0.25 * SHORTER
    grid[start + 1] += y * gap + (places[right + 1] - places[left + 1] + places[above + 1] - places[below + 1]) * 0.25 * SHORTER
    grid[start + 2] += z * gap + (places[right + 2] - places[left + 2] + places[above + 2] - places[below + 2]) * 0.25 * SHORTER
  }
}
