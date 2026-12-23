import { Group } from 'three'
import { celesteLook, celestePhysique, gracaLook, gracaPhysique } from '../cast/looks'
import { createPerformer } from '../cast/performer'
import { createWaltz } from '../cast/waltz'
import { createFilmCrowd } from '../set/crowd'
import { createPhotograph } from '../set/photograph'
import { createFilmRiver } from '../set/river'
import { createTerrace } from '../set/terrace'
import { createFilmTram } from '../set/tram'
import { createShawl } from '../shawl/shawl'
import type { FilmPart } from './filmPart'

export function createFilmWorld() {
  const cast = {
    celeste: createPerformer(celestePhysique, celesteLook),
    graca: createPerformer(gracaPhysique, gracaLook),
    tram: createFilmTram(),
    terrace: createTerrace(),
    photograph: createPhotograph(),
    crowd: createFilmCrowd(),
    river: createFilmRiver(),
    shawl: createShawl(),
  }
  const { celeste, graca } = cast
  const waltz = createWaltz(
    {
      physique: gracaPhysique,
      get figure() {
        return graca.figure
      },
    },
    {
      physique: celestePhysique,
      get figure() {
        return celeste.figure
      },
    }
  )
  const parts: FilmPart[] = Object.values(cast)
  const group = new Group()
  parts.forEach(part => group.add(part.group))

  return {
    ...cast,
    waltz,
    group,
    reset: () => parts.forEach(part => part.reset()),
    advance: (frameTime: number) => parts.forEach(part => part.advance(frameTime)),
    advanceForgetful: (frameTime: number) =>
      parts.forEach(part => {
        if (!part.remember) part.advance(frameTime)
      }),
    remember() {
      const memories = parts.flatMap(part => part.remember?.() ?? [])
      return () => memories.forEach(restore => restore())
    },
    show: () => parts.forEach(part => part.show()),
    dispose: () => parts.forEach(part => part.dispose()),
  }
}

export type FilmWorld = ReturnType<typeof createFilmWorld>
