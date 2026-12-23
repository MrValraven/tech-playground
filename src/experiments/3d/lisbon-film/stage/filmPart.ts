import type { Object3D } from 'three'

export interface FilmPart {
  group: Object3D
  reset: () => void
  advance: (frameTime: number) => void
  show: () => void
  remember?: () => () => void
  dispose: () => void
}
