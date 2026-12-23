import { MeshBasicMaterial } from 'three'
import { placeJewelVertices } from './placementShaders'

export function createContactShadeMaterial() {
  const material = new MeshBasicMaterial({
    color: '#24100a',
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  })
  material.onBeforeCompile = shader => {
    placeJewelVertices(shader, {
      placement: 'worn',
      isLit: false,
      parsGlsl: 'attribute float shade;\nvarying float vShade;',
      mainGlsl: 'vShade = shade;',
    })
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShade;')
      .replace('#include <map_fragment>', 'diffuseColor.a *= vShade;')
  }
  material.customProgramCacheKey = () => 'portrait-contact-shade'
  return material
}
