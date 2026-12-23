import { clamp, smooth } from '../body/turning'

export type PathPoint = readonly [x: number, z: number]

const CORNER_REACH = 0.4
const LOOK_AHEAD = 0.3
const SAMPLES = 5

const spot = { x: 0, z: 0 }
const rounded = { x: 0, z: 0 }

export function pathLength(points: readonly PathPoint[]) {
  let length = 0
  for (let index = 1; index < points.length; index++) length += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1])
  return length
}

function locate(points: readonly PathPoint[], distance: number) {
  let remaining = distance
  for (let index = 1; index < points.length; index++) {
    const [fromX, fromZ] = points[index - 1]
    const [toX, toZ] = points[index]
    const length = Math.hypot(toX - fromX, toZ - fromZ)
    if (remaining <= length || index === points.length - 1) {
      const share = length > 0 ? clamp(remaining / length, 0, 1) : 0
      spot.x = fromX + (toX - fromX) * share
      spot.z = fromZ + (toZ - fromZ) * share
      return
    }
    remaining -= length
  }
}

export function placeOnPath(points: readonly PathPoint[], wantedDistance: number) {
  const total = pathLength(points)
  const distance = clamp(wantedDistance, 0, total)
  const reach = Math.min(CORNER_REACH, distance, total - distance)
  rounded.x = 0
  rounded.z = 0
  for (let sample = 0; sample < SAMPLES; sample++) {
    locate(points, distance + reach * ((sample / (SAMPLES - 1)) * 2 - 1))
    rounded.x += spot.x / SAMPLES
    rounded.z += spot.z / SAMPLES
  }
  const { x, z } = rounded
  locate(points, Math.max(0, distance - LOOK_AHEAD))
  const behindX = spot.x
  const behindZ = spot.z
  locate(points, Math.min(total, distance + LOOK_AHEAD))
  return { x, z, heading: Math.atan2(spot.x - behindX, spot.z - behindZ) }
}

export function walkedDistance(seconds: number, pace: number, distance: number, easeIn = 0.6, easeOut = 0.7) {
  const cruise = distance / pace
  const starting = Math.min(easeIn, cruise)
  const stopping = Math.min(easeOut, cruise)
  const total = cruise + (starting + stopping) / 2
  const time = clamp(seconds, 0, total)
  if (time < starting) return (pace * time * time) / (2 * Math.max(starting, 0.001))
  const left = total - time
  if (left < stopping) return distance - (pace * left * left) / (2 * Math.max(stopping, 0.001))
  return pace * (time - starting / 2)
}

export const turnedHeading = (from: number, to: number, share: number) => {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + difference * smooth(share)
}
