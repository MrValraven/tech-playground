import type { Vector3 } from 'three'
import type { FlightPath } from '../../shawl/shawl'

export type Waypoint = readonly [seconds: number, x: number, y: number, z: number]

function slopeAt(waypoints: readonly Waypoint[], index: number, axis: number) {
  const before = waypoints[Math.max(0, index - 1)]
  const after = waypoints[Math.min(waypoints.length - 1, index + 1)]
  return (after[axis] - before[axis]) / (after[0] - before[0])
}

export function flightThrough(waypoints: readonly Waypoint[], startsAt = waypoints[0][0]): FlightPath {
  const last = waypoints.length - 1
  const along = (seconds: number, axis: number) => {
    if (seconds >= waypoints[last][0]) return waypoints[last][axis] + (seconds - waypoints[last][0]) * slopeAt(waypoints, last, axis)
    const index = Math.max(0, waypoints.findLastIndex(([passedAt]) => passedAt <= seconds))
    const from = waypoints[index]
    const to = waypoints[index + 1]
    const span = to[0] - from[0]
    const share = (seconds - from[0]) / span
    const squared = share * share
    const cubed = squared * share
    return (
      from[axis] * (2 * cubed - 3 * squared + 1) +
      slopeAt(waypoints, index, axis) * span * (cubed - 2 * squared + share) +
      to[axis] * (3 * squared - 2 * cubed) +
      slopeAt(waypoints, index + 1, axis) * span * (cubed - squared)
    )
  }
  return (elapsed: number, target: Vector3) => {
    const seconds = startsAt + elapsed
    target.set(along(seconds, 1), along(seconds, 2), along(seconds, 3))
  }
}
