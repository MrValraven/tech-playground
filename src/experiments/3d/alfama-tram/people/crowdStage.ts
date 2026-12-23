import { Group, Mesh } from 'three'
import type { BufferGeometry } from 'three'
import { ambience } from '../ambience'
import { castStreetLife } from './cast'
import { createCrowdMaterial, createCrowdShadowMaterial } from './crowdMaterial'
import type { Mood } from './casting'
import { JointFrames } from './jointFrames'
import { keepOffRoad } from './roadSafety'

function drawOnlyInShadowPass(mesh: Mesh<BufferGeometry>) {
  const { geometry } = mesh
  mesh.onBeforeShadow = () => geometry.setDrawRange(0, Infinity)
  mesh.onBeforeRender = () => geometry.setDrawRange(0, 0)
}

export function createStreetLife() {
  const { casting, acts } = castStreetLife()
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

  const mood: Mood = { frameTime: 0, elapsed: 0, crowd: 0, nightShare: 0, wetness: 0 }

  return {
    group,
    update(frameTime: number, crowd: number) {
      mood.frameTime = frameTime
      mood.elapsed += frameTime
      mood.crowd = crowd
      mood.nightShare = ambience.sky.nightShare
      mood.wetness = ambience.wetness.value
      for (const act of acts) act.update(mood)
      for (const { figure } of casting.actors) {
        if (!figure.isCrossingRoad) keepOffRoad(figure, figure.y)
        figure.update(frames, frameTime)
      }
      for (const beast of casting.beasts) {
        if (!beast.isCrossingRoad) keepOffRoad(beast, beast.y)
        beast.update(frames, frameTime)
      }
      for (const act of acts) act.finish?.(frames)
      frames.upload()
    },
    dispose() {
      for (const { geometry } of [solid, detail, silhouette]) geometry.dispose()
      material.dispose()
      shadowMaterial.dispose()
      frames.dispose()
    },
  }
}
