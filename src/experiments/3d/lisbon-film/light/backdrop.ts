import { Group } from 'three'
import type { Scene } from 'three'
import { ambience } from '../../alfama-tram/ambience'
import { createCloudNoise } from './backdrop/cloudNoise'
import { createOpenRiver } from './backdrop/openRiver'
import { createSkyDome } from './backdrop/skyDome'
import { readSkyLight } from './backdrop/skyLight'
import { createTown } from './backdrop/town'

export interface Backdrop {
  group: Group
  update: (scene: Scene, time: number) => void
  dispose: () => void
}

export function createBackdrop(): Backdrop {
  const noise = createCloudNoise()
  const dome = createSkyDome(noise)
  const town = createTown()
  const river = createOpenRiver(town.farBoats, noise)
  const group = new Group()
  group.add(dome.mesh, town.group, river.mesh)

  return {
    group,
    update(scene) {
      scene.background = ambience.sky.horizon
      readSkyLight()
      town.update()
      river.joinStrip(scene)
    },
    dispose() {
      dome.dispose()
      town.dispose()
      river.dispose()
      noise.dispose()
    },
  }
}
