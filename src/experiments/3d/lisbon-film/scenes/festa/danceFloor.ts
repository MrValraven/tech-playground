import { Vector3 } from 'three'
import { LOW_TOWN } from '../../../alfama-tram/terrain'
import { POSE } from '../../../alfama-tram/people/figure'
import type { Performer, Place, Side } from '../../cast/performer'
import { eased, mix } from '../../screenplay/easing'
import type { CameraPose } from '../../screenplay/shot'
import type { FilmWorld } from '../../stage/filmWorld'

export const FLOOR_LEVEL = LOW_TOWN + 0.03
const SHAWL_OVER_LEFT_SHOULDER = 0.043

const OUTSIDE_THE_SHAWL = new Set(['leftChest', 'rightChest', 'hips', 'leftThigh', 'rightThigh'])
const CLOSER = 0.1
const spot = new Vector3()
const outward = new Vector3()
const eyes = new Vector3()
const towardsPartner = new Vector3()

export function takeTheFloor({ celeste, graca, shawl, crowd, waltz }: FilmWorld, filmTime: number) {
  crowd.gather('festa')
  celeste.enter(-1.5, 20, 0)
  graca.enter(-1.5, 20.4, Math.PI)
  waltz.begin()
  waltz.danceAt(filmTime)
  graca.setHasCap(false)
  shawl.wearOn(celeste)
  shawl.avoid(graca.colliders.filter(({ name }) => OUTSIDE_THE_SHAWL.has(name)))
}

export const openShawl = ({ celeste, shawl }: FilmWorld, sinceEntering: number, share: number) =>
  shawl.drapeOnto(celeste, mix(1, share, eased(sinceEntering, 0.1, 0.9)))

export function dance({ celeste, graca, waltz }: FilmWorld, filmTime: number) {
  waltz.danceAt(filmTime)
  celeste.setHand('right', 'cup', 0.8, 0.2)
  graca.setHand('left', 'cup', 0.9, 0.2)
  graca.lookAt(celeste.eyes(eyes), 0.6)
}

export function restHandOn(partner: Performer, place: Place, toucher: Performer, side: Side, cover = 0, stroke = 0) {
  partner.surface(place, spot, outward, cover)
  spot.y -= stroke
  toucher.setHand(side, 'rest', 1, 0.8)
  toucher.reachTo(side, spot, 1.2, 'palm', outward)
}

export function nestle({ celeste, graca }: FilmWorld, share: number, stroke = 0) {
  const { figure } = celeste
  towardsPartner.set(graca.figure.x - figure.x, 0, graca.figure.z - figure.z).normalize()
  figure.x += towardsPartner.x * CLOSER * share
  figure.z += towardsPartner.z * CLOSER * share
  figure.aim[POSE.headRoll] += 0.4 * share
  figure.aim[POSE.headPitch] += 0.08 * share
  figure.aim[POSE.lean] += 0.06 * share
  graca.figure.aim[POSE.headRoll] += 0.14 * share
  restHandOn(graca, 'rightBlade', celeste, 'left', 0, stroke)
  restHandOn(celeste, 'leftShoulder', graca, 'right', SHAWL_OVER_LEFT_SHOULDER)
  graca.palm('left', spot).addScaledVector(towardsPartner, -0.02)
  celeste.reachTo('right', spot, 1.2, 'palm')
}

export const betweenLeads = ({ celeste, graca }: FilmWorld, height: number, target: Vector3) =>
  target.set((celeste.figure.x + graca.figure.x) / 2, FLOOR_LEVEL + height, (celeste.figure.z + graca.figure.z) / 2)

export interface Orbit {
  centre: Vector3
  degrees: number
  distance: number
  height: number
}

export function orbit(camera: CameraPose, { centre, degrees, distance, height }: Orbit) {
  const angle = (degrees / 180) * Math.PI
  camera.position.set(centre.x + Math.sin(angle) * distance, FLOOR_LEVEL + height, centre.z + Math.cos(angle) * distance)
}

export const drift = (from: Vector3, to: Vector3, share: number, target: Vector3) =>
  target.set(mix(from.x, to.x, share), mix(from.y, to.y, share), mix(from.z, to.z, share))
