import type { Shot } from '../screenplay/shot'
import { laneWallShots } from './climax/laneWall'
import { overTheCityShots } from './climax/overTheCity'
import { tramWindowShots } from './climax/tramWindow'

export const climaxShots: Shot[] = [...overTheCityShots, ...laneWallShots, ...tramWindowShots]
