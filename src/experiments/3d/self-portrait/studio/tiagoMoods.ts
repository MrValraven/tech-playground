import { MOODS } from '../../../../components/portrait/studio/moods'
import type { MoodLook, MoodName } from '../../../../components/portrait/studio/moods'

const { window, golden, neon } = MOODS

export const TIAGO_MOODS: Record<MoodName, MoodLook> = {
  window: {
    ...window,
    key: { ...window.key, intensity: 3.9, position: [-7.8, 5.8, 7.2] },
    rim: { ...window.rim, intensity: 2.1 },
    edge: { ...window.edge, intensity: 0.45 },
    ambient: '#1d2529',
    panels: [
      { color: '#fff0de', intensity: 2.6, position: [-7.5, 3.6, 5], scale: [4, 5, 1] },
      { color: '#c9d6da', intensity: 0.75, position: [8, 1, 5], scale: [3, 7, 1] },
      { color: '#ffd2b4', intensity: 2.2, position: [7, 3, -6], scale: [3, 8, 1] },
      { color: '#ffdcc4', intensity: 0.35, position: [0, -6, 6], scale: [7, 3, 1] },
      { color: '#dfeaf0', intensity: 0.8, position: [0, 9, 0], scale: [6, 6, 1] },
    ],
  },
  golden,
  neon,
}
