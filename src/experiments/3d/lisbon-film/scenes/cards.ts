import type { Shot } from '../screenplay/shot'
import { FILM_SECONDS, LAST_NOTE_ENDS } from '../screenplay/timing'

export const cardShots: Shot[] = [
  {
    name: 'endCard',
    from: LAST_NOTE_ENDS,
    to: FILM_SECONDS,
    light: { hour: 6.3 },
    frame(camera) {
      camera.position.set(-16, 4, 48)
      camera.target.set(2, 5, 0)
      camera.focalLength = 30
      camera.focusDistance = 50
      camera.aperture = 0
      camera.fade = 1
    },
  },
]
