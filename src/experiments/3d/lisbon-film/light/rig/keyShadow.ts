import { Vector3 } from 'three'
import type { Camera, SpotLight } from 'three'
import { CasterFrustum } from './casterFrustum'

const SHARE_OF_DISTANCE_SPARED = 0.04
const LEAST_SPARE = 0.3

const lamp = new Vector3()

export function castOnlyIntoView(light: SpotLight) {
  const { shadow } = light
  const casters = new CasterFrustum()
  const aimShadow = shadow.updateMatrices.bind(shadow)
  Object.assign(shadow, {
    _frustum: casters,
    updateMatrices(movedLight: SpotLight, viewCamera: Camera) {
      aimShadow(movedLight)
      lamp.setFromMatrixPosition(movedLight.matrixWorld)
      casters.keepWhatShadesTheViewFrom(viewCamera, lamp, Math.max(LEAST_SPARE, movedLight.distance * SHARE_OF_DISTANCE_SPARED))
    },
  })
}
