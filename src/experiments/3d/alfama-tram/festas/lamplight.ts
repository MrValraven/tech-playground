import { BufferAttribute, InstancedBufferAttribute, Vector3 } from 'three'
import type { BufferGeometry, Matrix4 } from 'three'

export interface Lamp {
  center: Vector3
  strength: number
  reach: number
}

const LIGHT_FIELDS = 4
const spot = new Vector3()

function gatherLight(lamps: Lamp[], target: Float32Array, offset: number) {
  for (const { center, strength, reach } of lamps) {
    const x = center.x - spot.x
    const y = center.y - spot.y
    const z = center.z - spot.z
    if (Math.abs(x) > reach || Math.abs(y) > reach || Math.abs(z) > reach) continue
    const distance = Math.hypot(x, y, z)
    if (distance > reach) continue
    const fade = 1 - distance / reach
    const received = (strength * fade * fade) / (0.4 + distance * distance * 0.45)
    const length = Math.max(distance, 0.05)
    target[offset] += (x / length) * received
    target[offset + 1] += (y / length) * received
    target[offset + 2] += (z / length) * received
    target[offset + 3] += received
  }
}

export function bakeLamplight(geometry: BufferGeometry, lamps: Lamp[]) {
  const { position } = geometry.attributes
  const light = new Float32Array(position.count * LIGHT_FIELDS)
  for (let vertex = 0; vertex < position.count; vertex++) {
    spot.fromBufferAttribute(position, vertex)
    gatherLight(lamps, light, vertex * LIGHT_FIELDS)
  }
  geometry.setAttribute('lamplight', new BufferAttribute(light, LIGHT_FIELDS))
  return geometry
}

const PROP_CENTER_LIFT = 0.12

export function bakePropLamplight(geometry: BufferGeometry, matrices: Matrix4[], lamps: Lamp[]) {
  const light = new Float32Array(matrices.length * LIGHT_FIELDS)
  matrices.forEach((matrix, index) => {
    spot.setFromMatrixPosition(matrix)
    spot.y += PROP_CENTER_LIFT
    gatherLight(lamps, light, index * LIGHT_FIELDS)
  })
  geometry.setAttribute('lamplight', new InstancedBufferAttribute(light, LIGHT_FIELDS))
  return geometry
}
