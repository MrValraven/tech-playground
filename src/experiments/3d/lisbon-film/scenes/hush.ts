import type { Shot } from '../screenplay/shot'
import { givingShots } from './hush/giving'
import { togetherShots } from './hush/together'
import { waitingShots } from './hush/waiting'

export const hushShots: Shot[] = [...waitingShots, ...givingShots, ...togetherShots]
