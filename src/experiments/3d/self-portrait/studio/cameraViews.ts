import type { CameraView } from '../../../../components/portrait/studio/CameraDirector'

export type ViewName = 'portrait' | 'face' | 'profile' | 'selfie'

export const VIEW_CHOICES = [
  { value: 'portrait', label: 'Portrait' },
  { value: 'face', label: 'Face' },
  { value: 'selfie', label: 'Selfie' },
  { value: 'profile', label: 'Profile' },
] as const

export const CAMERA_VIEWS: Record<ViewName, CameraView> = {
  portrait: { position: [2.6, -0.35, 11.6], target: [0, -1.25, 0] },
  face: { position: [1.5, -0.1, 6], target: [0.02, -0.15, 0.3] },
  selfie: { position: [3.2, 0.75, 5.1], target: [0.1, -0.2, 0.05] },
  profile: { position: [7.8, -0.2, 0.9], target: [0, -0.4, -0.1] },
}
