import { Vector3 } from 'three'
import { choreograph } from '../../alfama-tram/people/dancing'
import type { DancePartner } from '../../alfama-tram/people/dancing'
import { LOW_TOWN } from '../../alfama-tram/terrain'
import { beatAt } from '../screenplay/timing'

const LEADS_COUPLE = 0
const BEATS_PER_ROUND = 64
const ROUNDS_DANCED_BEFORE = 2
const HEAD_START = BEATS_PER_ROUND * ROUNDS_DANCED_BEFORE
const LEADS_CIRCLE = new Vector3(-2.25, LOW_TOWN, 21)

export function createWaltz(leading: DancePartner, following: DancePartner) {
  const { takeTheFloor, dance } = choreograph(leading, following, { kind: 'dance', position: LEADS_CIRCLE, turn: 0 }, LEADS_COUPLE)

  return {
    begin: takeTheFloor,
    danceAt: (filmTime: number) => dance(beatAt(filmTime) + HEAD_START),
  }
}

export type Waltz = ReturnType<typeof createWaltz>
