import { Vector3 } from 'three'
import { spots } from '../../../alfama-tram/neighbourhood'
import type { Spot } from '../../../alfama-tram/neighbourhood'
import type { Act, Casting, Mood } from '../../../alfama-tram/people/casting'
import { leadCouple } from '../../../alfama-tram/people/dancing'
import { fillCafe, gatherAtKiosk, leanFromWindow, meetAndChat, playFado, sitOnDoorstep, takeInView, tendGrill } from '../../../alfama-tram/people/gatherings'
import { LOW_TOWN, trackZ } from '../../../alfama-tram/terrain'
import { beatAt } from '../../screenplay/timing'
import { watchTheDance } from './onlookers'
import { strollThrough } from './strollers'

export type CrowdScene = 'nobody' | 'morning' | 'afternoon' | 'festa'

const COMPANION_COUPLES = [
  { couple: 1, x: -5, z: 19.4 },
  { couple: 2, x: -3.5, z: 23.4 },
  { couple: 3, x: 1.7, z: 22.2 },
]
const UNPAINTED_GROUND = LOW_TOWN - 0.03
const SOUTH_PAVEMENT = 3.3

function spotNear(kind: Spot['kind'], x: number, z: number) {
  const near = spots
    .filter(spot => spot.kind === kind)
    .toSorted((first, second) => Math.hypot(first.position.x - x, first.position.z - z) - Math.hypot(second.position.x - x, second.position.z - z))
  return near[0]
}

const inDanceTime = (act: Act): Act => {
  const danced: Mood = { frameTime: 0, elapsed: 0, crowd: 0, nightShare: 0, wetness: 0 }
  return {
    update(mood) {
      Object.assign(danced, mood)
      danced.elapsed = beatAt(mood.elapsed)
      act.update(danced)
    },
  }
}

const pavement = (x: number, side: number) => [x, trackZ(x) + side] as const

function morningTroupe(casting: Casting): Act[] {
  return [
    ...leanFromWindow(casting, spotNear('window', -10.3, -1.3)),
    strollThrough(casting, { from: pavement(-17, SOUTH_PAVEMENT), to: pavement(-9, SOUTH_PAVEMENT), pace: 0.85, startsAt: 18, request: { age: 'elder' } }),
  ]
}

function afternoonTroupe(casting: Casting): Act[] {
  return [
    ...leanFromWindow(casting, spotNear('window', -1, -3.1)),
    ...leanFromWindow(casting, spotNear('window', -27.5, -1.4)),
    ...sitOnDoorstep(casting, spotNear('doorstep', -31.2, 9.2)),
    ...sitOnDoorstep(casting, spotNear('doorstep', -27.6, -0.9)),
    ...takeInView(casting, spotNear('viewpoint', -33, 11.3), 0),
  ]
}

function festaTroupe(casting: Casting): Act[] {
  const floor = spotNear('dance', -1.4, 19.7)
  const chats = [
    { x: 4.4, y: LOW_TOWN, z: 18.2 },
    { x: -8.3, y: LOW_TOWN, z: 18.1 },
    { x: -11.8, y: LOW_TOWN, z: 18 },
  ]
  return [
    ...playFado(casting, spotNear('busker', -2.8, 15.8)),
    ...COMPANION_COUPLES.flatMap(({ couple, x, z }) => leadCouple(casting, { ...floor, position: new Vector3(x, UNPAINTED_GROUND, z) }, couple)).map(inDanceTime),
    ...watchTheDance(casting, floor.position),
    ...fillCafe(casting, spotNear('cafe', 2.4, 16.2)),
    ...fillCafe(casting, spotNear('cafe', -11.2, 16.2)),
    ...gatherAtKiosk(casting, spotNear('kiosk', -6.4, 16)),
    ...tendGrill(casting, spotNear('grill', 7.4, 16)),
    ...chats.flatMap((meeting, index) => meetAndChat(casting, meeting, 2 + (index % 2))),
  ]
}

export const troupes: Record<Exclude<CrowdScene, 'nobody'>, (casting: Casting) => Act[]> = {
  morning: morningTroupe,
  afternoon: afternoonTroupe,
  festa: festaTroupe,
}
