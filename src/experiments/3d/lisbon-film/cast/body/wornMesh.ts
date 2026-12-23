import { Mesh, Sphere, Vector3 } from 'three'
import type { Camera } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import type { Bones } from './bones'
import { createClothMaterial, createWornShadowMaterial } from './cloth/clothMaterial'
import { ARM_BONE, armBone, BONE, SIDES } from './skeleton'
import type { GarmentMesh } from './tailoring/garmentMesh'

const CLOSE_VIEW = 4.2
const eye = new Vector3()

export function createWornMesh(garments: GarmentMesh, { scale }: Physique, bones: Bones, boniness: number) {
  const { geometry, ranges } = garments.build()
  const material = createClothMaterial(bones.texture, boniness)
  const shadowMaterial = createWornShadowMaterial(bones.texture)
  const mesh = new Mesh(geometry, material)
  const hands = SIDES.map(side => bones.spots[armBone(side, ARM_BONE.hand)])
  const surrounding = new Sphere(new Vector3(), scale * 1.3)
  geometry.boundingSphere = surrounding
  mesh.customDepthMaterial = shadowMaterial
  mesh.castShadow = true
  mesh.receiveShadow = true

  const areHandsClose = (camera: Camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld)
    const nearest = Math.min(...hands.map(spot => spot.distanceTo(eye)))
    return camera.projectionMatrix.elements[5] > CLOSE_VIEW * nearest
  }
  const drawFromAfar = () => geometry.setDrawRange(ranges.close, ranges.worn + ranges.far)
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    if (areHandsClose(camera)) geometry.setDrawRange(0, ranges.close + ranges.worn)
    else drawFromAfar()
  }
  mesh.onBeforeShadow = () => geometry.setDrawRange(ranges.close + ranges.worn + ranges.far, ranges.outline)
  mesh.onAfterShadow = drawFromAfar
  drawFromAfar()

  return {
    mesh,
    surrounding,
    show: () => surrounding.center.copy(bones.spots[BONE.pelvis]),
    dispose() {
      geometry.dispose()
      material.dispose()
      shadowMaterial.dispose()
    },
  }
}
