import type { Vector3Tuple } from 'three'

export type ViewpointName = 'hill' | 'tram' | 'square' | 'river'

interface Viewpoint {
  camera: Vector3Tuple
  target: Vector3Tuple
}

export const viewpoints: Record<ViewpointName, Viewpoint> = {
  hill: { camera: [-134, 128, 238], target: [2.6, -2.5, 0] },
  tram: { camera: [-24.6, 6.6, 12.4], target: [4, 4.4, -2] },
  square: { camera: [-20, 9, 48], target: [-3, -5, 14] },
  river: { camera: [42, -2, 66], target: [4, 0, 14] },
}

export const viewpointChoices: { value: ViewpointName; label: string }[] = [
  { value: 'hill', label: 'Whole hill' },
  { value: 'tram', label: 'Tram street' },
  { value: 'square', label: 'Square' },
  { value: 'river', label: 'River' },
]
