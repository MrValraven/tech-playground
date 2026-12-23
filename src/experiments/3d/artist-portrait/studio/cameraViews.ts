import type { CameraView } from '../../../../components/portrait/studio/CameraDirector'

export type ViewName = 'portrait' | 'face' | 'profile' | 'coat'

export const VIEW_CHOICES = [
  { value: 'portrait', label: 'Portrait' },
  { value: 'face', label: 'Face' },
  { value: 'profile', label: 'Profile' },
  { value: 'coat', label: 'Coat' },
] as const

export const CAMERA_VIEWS: Record<ViewName, CameraView> = {
  portrait: { position: [2.4, -0.55, 11.2], target: [0, -1.35, 0] },
  face: { position: [1.35, -0.1, 5.4], target: [0.02, -0.2, 0.35] },
  profile: { position: [7.4, -0.2, 0.9], target: [0, -0.45, 0.15] },
  coat: { position: [2.8, -1.7, 16.4], target: [0, -2.9, 0] },
}
