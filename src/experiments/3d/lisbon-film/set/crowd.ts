import { Group, Mesh } from 'three'
import type { BufferGeometry } from 'three'
import { ambience } from '../../alfama-tram/ambience'
import type { Act, Actor, Mood } from '../../alfama-tram/people/casting'
import { createCrowdMaterial, createCrowdShadowMaterial } from '../../alfama-tram/people/crowdMaterial'
import { JointFrames } from '../../alfama-tram/people/jointFrames'
import type { FilmPart } from '../stage/filmPart'
import { FilmCasting } from './crowd/filmCasting'
import { hangStairLanterns } from './crowd/stairLanterns'
import { troupes } from './crowd/troupes'
import type { CrowdScene } from './crowd/troupes'

export type { CrowdScene } from './crowd/troupes'

const CASTING_SEEDS = { morning: 1928, afternoon: 2888262890, festa: 4257087724 }
const EVERYONE = 4
const SETTLING_STEPS = 6
const SETTLING_STEP = 0.1

export interface FilmCrowd extends FilmPart {
  gather: (scene: CrowdScene) => void
}

interface Troupe {
  acts: Act[]
  actors: { actor: Actor; mark: { x: number; y: number; z: number; heading: number } }[]
}

function drawOnlyInShadowPass(mesh: Mesh<BufferGeometry>) {
  const { geometry } = mesh
  mesh.onBeforeShadow = () => geometry.setDrawRange(0, Infinity)
  mesh.onBeforeRender = () => geometry.setDrawRange(0, 0)
}

function assembleTroupe(casting: FilmCasting, name: keyof typeof CASTING_SEEDS): Troupe {
  casting.startTroupe(CASTING_SEEDS[name])
  const firstActor = casting.actors.length
  const acts = troupes[name](casting)
  const actors = casting.actors.slice(firstActor).map(actor => {
    const { x, y, z, heading } = actor.figure
    return { actor, mark: { x, y, z, heading } }
  })
  return { acts, actors }
}

export function createFilmCrowd(): FilmCrowd {
  const casting = new FilmCasting()
  const troupeFor: Record<Exclude<CrowdScene, 'nobody'>, Troupe> = {
    morning: assembleTroupe(casting, 'morning'),
    afternoon: assembleTroupe(casting, 'afternoon'),
    festa: assembleTroupe(casting, 'festa'),
  }
  const frames = new JointFrames(casting.rowCount)
  const material = createCrowdMaterial(frames.texture)
  const shadowMaterial = createCrowdShadowMaterial(frames.texture)
  const group = new Group()
  const solid = new Mesh(casting.solid.build(), material)
  const detail = new Mesh(casting.detail.build(), material)
  const silhouette = new Mesh(casting.silhouette.build(), shadowMaterial)
  silhouette.castShadow = true
  silhouette.customDepthMaterial = shadowMaterial
  drawOnlyInShadowPass(silhouette)
  for (const mesh of [solid, detail]) mesh.receiveShadow = true
  for (const mesh of [solid, detail, silhouette]) {
    mesh.frustumCulled = false
    group.add(mesh)
  }

  const stairLanterns = hangStairLanterns()
  group.add(stairLanterns.group)

  const mood: Mood = { frameTime: 0, elapsed: 0, crowd: EVERYONE, nightShare: 0, wetness: 0 }
  let present: Troupe | null = null
  let isArriving = false
  let pendingSeconds = 0

  const perform = ({ acts, actors }: Troupe, elapsed: number, frameTime: number) => {
    mood.elapsed = elapsed
    mood.frameTime = frameTime
    mood.nightShare = ambience.sky.nightShare
    for (const act of acts) act.update(mood)
    for (const { actor } of actors) actor.figure.update(frames, frameTime)
    for (const act of acts) act.finish?.(frames)
  }

  const arrive = (troupe: Troupe, elapsed: number) => {
    for (const { actor, mark } of troupe.actors) {
      actor.figure.placeAt(mark.x, mark.y, mark.z, mark.heading)
      actor.figure.isWanted = true
      actor.figure.presence = 1
    }
    for (let step = SETTLING_STEPS; step > 0; step--) perform(troupe, elapsed - step * SETTLING_STEP, SETTLING_STEP)
  }

  return {
    group,
    gather(scene) {
      present = scene === 'nobody' ? null : troupeFor[scene]
      isArriving = present !== null
      group.visible = present !== null
      stairLanterns.group.visible = scene === 'festa'
    },
    reset() {
      for (const { actor } of present?.actors ?? []) {
        actor.figure.isWanted = false
        actor.figure.presence = 0
        frames.hide(actor.figure.row)
      }
      present = null
      isArriving = false
      group.visible = false
      pendingSeconds = 0
    },
    advance(frameTime) {
      pendingSeconds += frameTime
    },
    show() {
      if (!present) return
      const elapsed = ambience.elapsed.value
      if (isArriving) arrive(present, elapsed)
      else perform(present, elapsed, pendingSeconds)
      isArriving = false
      pendingSeconds = 0
      frames.upload()
    },
    dispose() {
      for (const { geometry } of [solid, detail, silhouette]) geometry.dispose()
      stairLanterns.dispose()
      material.dispose()
      shadowMaterial.dispose()
      frames.dispose()
    },
  }
}
