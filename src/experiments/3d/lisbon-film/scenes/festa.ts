import type { Shot } from '../screenplay/shot'
import { danceClose, waltzing } from './festa/dance'
import { downToTheSquare } from './festa/downToTheSquare'
import { lanterns } from './festa/lanterns'

export const festaShots: Shot[] = [downToTheSquare, waltzing, danceClose, lanterns]
