import type { Vector3 } from 'three'
import type { FringeChains } from '../fringe/fringeChains'

interface Moving {
  places: Float64Array
  earlier: Float64Array
}

const turnInto = (from: Float64Array, to: Float64Array, { x, y, z }: Vector3, cosine: number, sine: number) => {
  for (let start = 0; start < from.length; start += 3) {
    const across = from[start]
    const deep = from[start + 2]
    to[start] = x + across * cosine + deep * sine
    to[start + 1] = y + from[start + 1]
    to[start + 2] = z - across * sine + deep * cosine
  }
}

const shiftedCopy = (values: Float64Array, { x, y, z }: Vector3) => values.map((value, index) => value - (index % 3 === 0 ? x : index % 3 === 1 ? y : z))

export function keepShape(cloth: Moving, fringe: FringeChains, origin: Vector3) {
  const kept = [cloth.places, cloth.earlier, fringe.places, fringe.earlier].map(values => shiftedCopy(values, origin))
  return (target: Moving, chains: FringeChains, spot: Vector3, yaw = 0) => {
    const cosine = Math.cos(yaw)
    const sine = Math.sin(yaw)
    ;[target.places, target.earlier, chains.places, chains.earlier].forEach((values, index) => turnInto(kept[index], values, spot, cosine, sine))
  }
}

export type SettledShape = ReturnType<typeof keepShape>
