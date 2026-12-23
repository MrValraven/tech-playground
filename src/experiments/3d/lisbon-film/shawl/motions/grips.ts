import type { Vector3 } from 'three'
import type { ClothSimulation } from '../cloth/clothSimulation'
import { SIDE } from '../cloth/weave'

const LAST = SIDE - 1

export interface Grip {
  nodes: readonly (readonly [number, number])[]
  spot: Vector3
  isHolding: boolean
}

export const cornerNodes = {
  left: [
    [0, 0],
    [1, 0],
  ],
  right: [
    [LAST, 0],
    [LAST - 1, 0],
  ],
} as const

export function setFreedom({ freedom, weave }: ClothSimulation, nodes: Grip['nodes'], value: number) {
  for (const [column, row] of nodes) freedom.fill(value, weave.slots[row * SIDE + column] * 3, weave.slots[row * SIDE + column] * 3 + 3)
}

export function carryNodes({ places, earlier, weave }: ClothSimulation, { nodes, spot }: Grip, acrossX: number, acrossZ: number, spacing: number) {
  nodes.forEach(([column, row], index) => {
    const start = weave.slots[row * SIDE + column] * 3
    earlier[start] = places[start] = spot.x + acrossX * spacing * index
    earlier[start + 1] = places[start + 1] = spot.y
    earlier[start + 2] = places[start + 2] = spot.z + acrossZ * spacing * index
  })
}

export function middleOf(places: Float64Array, target: Vector3) {
  let x = 0
  let y = 0
  let z = 0
  for (let start = 0; start < places.length; start += 3) {
    x += places[start]
    y += places[start + 1]
    z += places[start + 2]
  }
  return target.set(x, y, z).multiplyScalar(3 / places.length)
}
