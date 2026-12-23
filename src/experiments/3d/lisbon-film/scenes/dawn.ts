import type { Shot } from '../screenplay/shot'
import { hangShawl, newDawn } from './dawn/clothesLine'
import { dawnRiver } from './dawn/dawnRiver'
import { openBasket, photographShot } from './dawn/memories'

export const dawnShots: Shot[] = [dawnRiver, openBasket, photographShot, hangShawl]

export const newDawnShots: Shot[] = [newDawn]
