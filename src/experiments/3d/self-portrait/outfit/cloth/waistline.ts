import { legField } from '../../sculpt/bodyShape'
import { createWaist } from '../../../../../components/portrait/cloth/waist'
import { armlessTorso } from './torso'

export const BELT_DROP = 1.36
export const WAIST_HEIGHT = -4.89 - BELT_DROP
export const TROUSER_PLAN = { waistHeight: WAIST_HEIGHT, length: 3, rows: 28, hipAround: 9.35, hemAround: 9.5, tuckStarts: [7, 16, 41] } as const

export const waist = createWaist(armlessTorso, { legs: legField, legsStart: -6.6, widestReach: 2.3 })
