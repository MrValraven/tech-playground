export type MoodName = 'window' | 'golden' | 'neon'

type Place = [number, number, number]

interface LightLook {
  color: string
  intensity: number
  position: Place
}

interface PanelLook {
  color: string
  intensity: number
  position: Place
  scale: Place
}

export interface MoodLook {
  key: LightLook
  rim: LightLook
  edge: LightLook
  ambient: string
  glow: string
  catchlight: string
  catchlightStrength: number
  panels: readonly PanelLook[]
}

export const MOOD_CHOICES = [
  { value: 'window', label: 'Window' },
  { value: 'golden', label: 'Golden hour' },
  { value: 'neon', label: 'Neon' },
] as const

export const MOODS: Record<MoodName, MoodLook> = {
  window: {
    key: { color: '#ffecd8', intensity: 3.5, position: [-7, 6.2, 8] },
    rim: { color: '#ffc9a6', intensity: 3.4, position: [5.6, 3.8, -8.6] },
    edge: { color: '#a9d4e6', intensity: 1.5, position: [-8, 2, -6] },
    ambient: '#2c383d',
    glow: '#3c5556',
    catchlight: '#fff3e4',
    catchlightStrength: 2.6,
    panels: [
      { color: '#fff0de', intensity: 3, position: [-6.5, 4, 6.5], scale: [4, 5, 1] },
      { color: '#c9d6da', intensity: 1.5, position: [8, 1, 5], scale: [3, 7, 1] },
      { color: '#ffd2b4', intensity: 2.2, position: [7, 3, -6], scale: [3, 8, 1] },
      { color: '#ffdcc4', intensity: 0.75, position: [0, -6, 6], scale: [7, 3, 1] },
      { color: '#dfeaf0', intensity: 0.9, position: [0, 9, 0], scale: [6, 6, 1] },
    ],
  },
  golden: {
    key: { color: '#ffcf9a', intensity: 3.9, position: [-8.6, 3.4, 7] },
    rim: { color: '#ff9a5c', intensity: 5, position: [5, 3.4, -9.5] },
    edge: { color: '#ffb066', intensity: 1.6, position: [-7, 4, -7] },
    ambient: '#33302f',
    glow: '#6a4a35',
    catchlight: '#ffd9a4',
    catchlightStrength: 2.8,
    panels: [
      { color: '#ffd6a6', intensity: 3, position: [-8.5, 2, 5], scale: [4, 4, 1] },
      { color: '#8fa3c2', intensity: 0.9, position: [8, 2, 5], scale: [4, 7, 1] },
      { color: '#ff9a57', intensity: 3.2, position: [7, 3, -6], scale: [3, 8, 1] },
      { color: '#e08a5a', intensity: 0.8, position: [0, -6, 6], scale: [7, 3, 1] },
    ],
  },
  neon: {
    key: { color: '#ffb7c4', intensity: 2.7, position: [-6.4, 5, 8.4] },
    rim: { color: '#22c7ff', intensity: 6.5, position: [4.6, 3, -9.5] },
    edge: { color: '#ff3f8f', intensity: 5, position: [-6, 2.4, -8] },
    ambient: '#1d2438',
    glow: '#3c3560',
    catchlight: '#ffd6e2',
    catchlightStrength: 2.4,
    panels: [
      { color: '#ff9fb8', intensity: 2.2, position: [-6.5, 3.5, 6.5], scale: [4, 5, 1] },
      { color: '#2fb4ff', intensity: 2.6, position: [8, 1, 3], scale: [2.4, 8, 1] },
      { color: '#ff4f9a', intensity: 3, position: [-8, 2, -4], scale: [2, 8, 1] },
      { color: '#5a6cff', intensity: 0.8, position: [0, -6, 6], scale: [7, 3, 1] },
    ],
  },
}
