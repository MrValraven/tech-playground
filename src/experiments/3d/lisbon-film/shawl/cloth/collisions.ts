import type { Vector3 } from 'three'
import { rememberValues } from '../memory'

export interface Capsule {
  from: Vector3
  to: Vector3
  radius: number
}

export interface Wall {
  normal: Vector3
  distance: number
  grip: number
}

const SKIN = 0.012

export function keepOutOfWalls(places: Float64Array, earlier: Float64Array, walls: readonly Wall[]) {
  for (const { normal, distance, grip } of walls) {
    const { x: normalX, y: normalY, z: normalZ } = normal
    for (let start = 0; start < places.length; start += 3) {
      const height = places[start] * normalX + places[start + 1] * normalY + places[start + 2] * normalZ - distance - SKIN
      if (height >= 0) continue
      places[start] -= normalX * height
      places[start + 1] -= normalY * height
      places[start + 2] -= normalZ * height
      earlier[start] += (places[start] - earlier[start]) * grip
      earlier[start + 1] += (places[start + 1] - earlier[start + 1]) * grip
      earlier[start + 2] += (places[start + 2] - earlier[start + 2]) * grip
    }
  }
}

export function keepOutOfSolid(places: Float64Array, earlier: Float64Array, faces: readonly Wall[]) {
  for (let start = 0; start < places.length; start += 3) {
    let shallowest = -Infinity
    let nearest = faces[0]
    for (const face of faces) {
      const { normal } = face
      const height = places[start] * normal.x + places[start + 1] * normal.y + places[start + 2] * normal.z - face.distance - SKIN
      if (height <= shallowest) continue
      shallowest = height
      nearest = face
      if (height >= 0) break
    }
    if (shallowest >= 0) continue
    const { normal, grip } = nearest
    places[start] -= normal.x * shallowest
    places[start + 1] -= normal.y * shallowest
    places[start + 2] -= normal.z * shallowest
    earlier[start] += (places[start] - earlier[start]) * grip
    earlier[start + 1] += (places[start + 1] - earlier[start + 1]) * grip
    earlier[start + 2] += (places[start + 2] - earlier[start + 2]) * grip
  }
}

const VALUES_PER_CAPSULE = 7

export class CapsuleTrail {
  readonly spots: Float64Array
  private readonly past: Float64Array
  private readonly present: Float64Array
  private readonly moves: Float64Array
  count = 0

  constructor(most: number) {
    this.spots = new Float64Array(most * VALUES_PER_CAPSULE)
    this.past = new Float64Array(most * VALUES_PER_CAPSULE)
    this.present = new Float64Array(most * VALUES_PER_CAPSULE)
    this.moves = new Float64Array(most * 3)
  }

  follow(capsules: readonly Capsule[], isFirst: boolean) {
    const { past, present } = this
    this.count = Math.min(capsules.length, past.length / VALUES_PER_CAPSULE)
    past.set(present)
    for (let index = 0; index < this.count; index++) {
      const { from, to, radius } = capsules[index]
      const start = index * VALUES_PER_CAPSULE
      present[start] = from.x
      present[start + 1] = from.y
      present[start + 2] = from.z
      present[start + 3] = to.x
      present[start + 4] = to.y
      present[start + 5] = to.z
      present[start + 6] = radius
    }
    if (isFirst) past.set(present)
  }

  remember() {
    const restoreValues = rememberValues(this.present)
    const { count } = this
    return () => {
      restoreValues()
      this.count = count
    }
  }

  moveTo(share: number, tickShare: number) {
    const { spots, past, present, moves } = this
    for (let index = 0; index < this.count * VALUES_PER_CAPSULE; index++) spots[index] = past[index] + (present[index] - past[index]) * share
    for (let index = 0; index < this.count; index++) {
      const start = index * VALUES_PER_CAPSULE
      for (let axis = 0; axis < 3; axis++) {
        moves[index * 3 + axis] = ((present[start + axis] + present[start + axis + 3] - past[start + axis] - past[start + axis + 3]) / 2) * tickShare
      }
    }
  }

  keepOut(places: Float64Array, earlier: Float64Array, thickness: Float64Array, grip: number) {
    const { spots, moves, count } = this
    for (let index = 0; index < count; index++) {
      const capsule = index * VALUES_PER_CAPSULE
      const fromX = spots[capsule]
      const fromY = spots[capsule + 1]
      const fromZ = spots[capsule + 2]
      const alongX = spots[capsule + 3] - fromX
      const alongY = spots[capsule + 4] - fromY
      const alongZ = spots[capsule + 5] - fromZ
      const radius = spots[capsule + 6]
      const shareOfLength = 1 / (alongX * alongX + alongY * alongY + alongZ * alongZ + 1e-9)
      const moveX = moves[index * 3]
      const moveY = moves[index * 3 + 1]
      const moveZ = moves[index * 3 + 2]
      for (let start = 0; start < places.length; start += 3) {
        const offsetX = places[start] - fromX
        const offsetY = places[start + 1] - fromY
        const offsetZ = places[start + 2] - fromZ
        let share = (offsetX * alongX + offsetY * alongY + offsetZ * alongZ) * shareOfLength
        share = share < 0 ? 0 : share > 1 ? 1 : share
        const apartX = offsetX - alongX * share
        const apartY = offsetY - alongY * share
        const apartZ = offsetZ - alongZ * share
        const room = radius + thickness[start]
        const gap = apartX * apartX + apartY * apartY + apartZ * apartZ
        if (gap >= room * room) continue
        const distance = Math.sqrt(gap) + 1e-9
        const outward = (room - distance) / distance
        places[start] += apartX * outward
        places[start + 1] += apartY * outward
        places[start + 2] += apartZ * outward
        earlier[start] += (places[start] - moveX - earlier[start]) * grip
        earlier[start + 1] += (places[start + 1] - moveY - earlier[start + 1]) * grip
        earlier[start + 2] += (places[start + 2] - moveZ - earlier[start + 2]) * grip
      }
    }
  }
}
