import { createSkyState } from './daylight'

export const ambience = {
  sky: createSkyState(),
  wetness: { value: 0 },
  elapsed: { value: 0 },
  breeze: { value: 0.5 },
  gustPhase: { value: 0 },
}
