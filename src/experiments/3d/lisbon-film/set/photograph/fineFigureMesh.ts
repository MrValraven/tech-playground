import { FigureMesh } from '../../../alfama-tram/people/figureMesh'
import type { Ring, Triple } from '../../../alfama-tram/people/figureMesh'
import { JOINT } from '../../../alfama-tram/people/physique'

const FINER = 3

type LoftOptions = Parameters<FigureMesh['loft']>[1]
type TubeRadius = Parameters<FigureMesh['tube']>[1]
type TubeFinish = Parameters<FigureMesh['tube']>[2]

const eased = (before: number, from: number, to: number, after: number, share: number) => {
  const square = share * share
  const cube = square * share
  return 0.5 * (2 * from + (to - before) * share + (2 * before - 5 * from + 4 * to - after) * square + (3 * from - before - 3 * to + after) * cube)
}

function refineRings(rings: Ring[]): Ring[] {
  if (rings.length < 3) return rings
  const refined: Ring[] = []
  for (let index = 0; index < rings.length - 1; index++) {
    const before = rings[Math.max(0, index - 1)]
    const from = rings[index]
    const to = rings[index + 1]
    const after = rings[Math.min(rings.length - 1, index + 2)]
    for (let step = 0; step < FINER; step++) {
      const share = step / FINER
      const blend = (read: (ring: Ring) => number) => eased(read(before), read(from), read(to), read(after), share)
      refined.push({
        at: [blend(ring => ring.at[0]), from.at[1] + (to.at[1] - from.at[1]) * share, blend(ring => ring.at[2])],
        side: Math.max(0.0005, blend(ring => ring.side)),
        front: Math.max(0.0005, blend(ring => ring.front)),
        back: Math.max(0.0005, blend(ring => ring.back ?? ring.front)),
      })
    }
  }
  return [...refined, rings[rings.length - 1]]
}

const belongsToHead = ({ joints }: LoftOptions) => typeof joints !== 'function' && joints[0]?.[0] === JOINT.head

export class FineFigureMesh extends FigureMesh {
  override loft(rings: Ring[], options: LoftOptions) {
    if (belongsToHead(options)) {
      super.loft(rings, { ...options, segments: (options.segments ?? 8) * FINER })
      return
    }
    super.loft(options.axis === 'z' ? rings : refineRings(rings), { ...options, segments: (options.segments ?? 8) * FINER })
  }

  override tube(path: Triple[], radius: TubeRadius, finish: TubeFinish, sides = 5, isLoop = false) {
    super.tube(path, radius, finish, sides * 2, isLoop)
  }
}
