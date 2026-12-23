import type { Act, Casting } from '../../../alfama-tram/people/casting'
import { flightNear, glideLevel } from '../../../alfama-tram/people/treads'
import { groundHeight } from '../../../alfama-tram/terrain'

type Walk = Parameters<Casting['enlist']>[1]

interface Stroll {
  from: readonly [number, number]
  to: readonly [number, number]
  pace: number
  startsAt: number
  request?: Walk
}

export function strollThrough(casting: Casting, { from, to, pace, startsAt, request }: Stroll): Act {
  const actor = casting.enlist(0.1, request)
  const reachX = to[0] - from[0]
  const reachZ = to[1] - from[1]
  const length = Math.hypot(reachX, reachZ)
  const heading = Math.atan2(reachX, reachZ)
  return {
    update({ elapsed, crowd }) {
      const { figure } = actor
      const share = Math.min(1, Math.max(0, ((elapsed - startsAt) * pace) / length))
      figure.x = from[0] + reachX * share
      figure.z = from[1] + reachZ * share
      figure.y = glideLevel(figure.x, figure.z, groundHeight(figure.x, figure.z))
      figure.flight = flightNear(figure.x, figure.y, figure.z)
      figure.ground = groundHeight
      figure.heading = heading
      figure.isWanted = crowd > 0
      figure.relax()
      figure.footing = share > 0 && share < 1 ? 'walking' : 'standing'
    },
  }
}
