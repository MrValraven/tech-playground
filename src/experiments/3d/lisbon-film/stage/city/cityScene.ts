import { Group, InstancedMesh } from 'three'
import type { Mesh } from 'three'
import { signMaterial } from '../../../alfama-tram/festas/materials'
import { glowMaterial } from '../../../alfama-tram/glow'
import { buildFestas } from './festas'
import { buildStreets } from './streets'

const SIGN_GLOW = 0.42

export function createCityScene() {
  const streets = buildStreets()
  const festas = buildFestas()
  const { lightPools, airborne } = festas
  const buildings = [...streets.meshes, ...festas.meshes]
  const chunks = buildings.flatMap(building => [building, ...(building.children as Mesh[])])
  const everything: Mesh[] = [...chunks, lightPools, ...airborne]
  const group = new Group()
  group.name = 'city'
  group.add(...buildings, lightPools, ...airborne)
  let isEverythingUploaded = false

  return {
    group,
    lamps: streets.lamps,
    glowSpots: streets.glowSpots,
    lanternVolume: streets.lanternVolume,
    areLampsSeen: () => !isEverythingUploaded || glowMaterial.uniforms.lampShare.value > 0,
    followLamps(areLampsSeen: boolean) {
      signMaterial.emissiveIntensity = glowMaterial.uniforms.lampShare.value * SIGN_GLOW
      lightPools.visible = areLampsSeen
    },
    startCulling() {
      if (isEverythingUploaded) return
      isEverythingUploaded = true
      for (const mesh of chunks) mesh.frustumCulled = true
    },
    dispose() {
      for (const mesh of everything) {
        mesh.geometry.dispose()
        if (mesh instanceof InstancedMesh) mesh.dispose()
      }
      streets.lanternVolume.dispose()
    },
  }
}
