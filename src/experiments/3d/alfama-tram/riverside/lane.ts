import { MathUtils, Vector3 } from 'three'

export function createLane(points: Vector3[]) {
  const distances = [0]
  for (let index = 1; index < points.length; index++) distances.push(distances[index - 1] + points[index].distanceTo(points[index - 1]))
  const length = distances[distances.length - 1]

  return {
    length,
    pointAt(distance: number, target: Vector3) {
      let segment = 1
      while (segment < points.length - 1 && distances[segment] < distance) segment++
      const share = (distance - distances[segment - 1]) / (distances[segment] - distances[segment - 1])
      return target.lerpVectors(points[segment - 1], points[segment], share)
    },
    nearestTo(x: number) {
      let best = 0
      let closest = Infinity
      points.slice(1).forEach((point, index) => {
        const from = points[index]
        const share = from.x === point.x ? 0 : MathUtils.clamp((x - from.x) / (point.x - from.x), 0, 1)
        const gap = Math.abs(MathUtils.lerp(from.x, point.x, share) - x)
        if (gap < closest) {
          closest = gap
          best = MathUtils.lerp(distances[index], distances[index + 1], share)
        }
      })
      return best
    },
  }
}

export type Lane = ReturnType<typeof createLane>

export function edgeScale(distance: number, laneLength: number, halfLength: number) {
  const room = Math.min(distance, laneLength - distance)
  return MathUtils.smoothstep(room, 0, halfLength * 1.3)
}
