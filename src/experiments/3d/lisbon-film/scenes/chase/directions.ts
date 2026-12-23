import { Vector3 } from 'three'
import { POSE } from '../../../alfama-tram/people/figure'
import type { Performer } from '../../cast/performer'
import type { Shawl } from '../../shawl/shawl'

export const WEST = -Math.PI / 2
export const NORTH = Math.PI
export const SOUTH = 0

const followed = new Vector3()

export const isMomentOf = (moment: number, seconds: number, frameTime: number) => seconds >= moment && seconds - frameTime < moment

export function watchShawl(celeste: Performer, shawl: Shawl, headShare = 0.7) {
  celeste.lookAt(shawl.middle(followed), headShare)
}

export function leanIntoTheHurry(celeste: Performer, share = 1) {
  const { figure } = celeste
  figure.aim[POSE.lean] = celeste.physique.stoop + 0.1 * share
  figure.setArm('left', 0.02, 0.12, 0.22 + 0.45 * share)
  figure.setArm('right', 0.02, 0.12, 0.22 + 0.45 * share)
}
