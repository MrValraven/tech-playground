import { renderAir, renderGust, renderPegSnap, renderWater } from './airAndWater'
import { renderBreath, renderClothLanding, renderFlutter, renderGlasses, renderSoftStep, renderWorkStep } from './clothAndSteps'
import { renderCrickets, renderGull } from './creatures'
import { renderLaughter, renderMurmur } from './festaVoices'
import type { Samples, SoundRequest } from './signal'
import { renderFarBell, renderTramBell, renderTramClimbing, renderTramLeaving } from './tram'

export const lastingSounds = {
  air: renderAir,
  water: renderWater,
  gust: renderGust,
  flutter: renderFlutter,
  crickets: renderCrickets,
  murmur: renderMurmur,
  tramClimbing: renderTramClimbing,
  tramLeaving: renderTramLeaving,
} satisfies Record<string, (request: SoundRequest) => Samples[]>

export const momentarySounds = {
  gull: { render: renderGull, seconds: 2.4 },
  tramBell: { render: renderTramBell, seconds: 5 },
  farBell: { render: renderFarBell, seconds: 5 },
  pegSnap: { render: renderPegSnap, seconds: 0.6 },
  softStep: { render: renderSoftStep, seconds: 0.3 },
  workStep: { render: renderWorkStep, seconds: 0.35 },
  breath: { render: renderBreath, seconds: 1.35 },
  clothLanding: { render: renderClothLanding, seconds: 1.3 },
  laughter: { render: renderLaughter, seconds: 1.6 },
  glasses: { render: renderGlasses, seconds: 2 },
} satisfies Record<string, { render: (request: SoundRequest) => Samples[]; seconds: number }>

export type LastingSound = keyof typeof lastingSounds
export type MomentarySound = keyof typeof momentarySounds
