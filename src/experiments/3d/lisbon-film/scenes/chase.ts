import type { Shot } from '../screenplay/shot'
import { laneShots } from './chase/lane'
import { railShots } from './chase/rail'
import { streetShots } from './chase/street'
import { terraceShots } from './chase/terrace'

export const chaseShots: Shot[] = [...terraceShots, ...streetShots, ...railShots, ...laneShots]
