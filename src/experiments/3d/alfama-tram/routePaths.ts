import { MathUtils, Vector3 } from 'three'
import type { Vector3Tuple } from 'three'
import { sampleRange } from './loft'
import { HOUSE_DEPTH, PAVEMENT_EDGE, PLINTH, acrossStreet, hillHeight, stairPath, stairwayNamed, trackZ, upperStreetHeight } from './terrain'

const inset = 0.5
const alongs = sampleRange(PLINTH.left + inset, PLINTH.right - inset, 2)

export const alongTramStreet = (lateral: number) => alongs.map(x => acrossStreet(x, lateral, 0.14))

export const alongUpperStreet = (z: number) => alongs.map(x => new Vector3(x, upperStreetHeight(x), z))

export function hillLaneMiddle(x: number) {
  return MathUtils.lerp(trackZ(x) - PAVEMENT_EDGE - HOUSE_DEPTH, -12.5, 0.62)
}

export const alongHillLane = () => alongs.map(x => new Vector3(x, hillHeight(x), hillLaneMiddle(x)))

export const upStairs = (name: string, acrossShare?: number) => stairPath(stairwayNamed(name), acrossShare)

export function throughPoints(...stops: (Vector3 | Vector3[] | Vector3Tuple)[]) {
  return stops.flatMap(stop => {
    if (stop instanceof Vector3) return [stop]
    return typeof stop[0] === 'number' ? [new Vector3(...(stop as Vector3Tuple))] : (stop as Vector3[])
  })
}
