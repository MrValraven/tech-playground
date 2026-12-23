import type { Figure } from '../../../alfama-tram/people/figure'
import { treadsClimbed } from '../../../alfama-tram/people/treads'
import type { Flight } from '../../../alfama-tram/people/treads'
import { TERRACE_LEVEL } from '../../../alfama-tram/terrain'
import { clamp } from '../../screenplay/easing'

const ROUNDED_TREADS = 0.6

const steps: Flight = { axis: 'x', lowAt: 7.61, uphill: 1, run: 0.36, rise: 0.19, lowLevel: 5.2, stepCount: 4, across: [4.1, 6.2] }

const roundedRamp = (treads: number) => {
  const share = clamp((treads + ROUNDED_TREADS) / (2 * ROUNDED_TREADS), 0, 1)
  return treads >= ROUNDED_TREADS ? treads : share * share * ROUNDED_TREADS
}

const besideSteps = (x: number) => (x > 9 ? TERRACE_LEVEL : steps.lowLevel)

export function levelOnTerraceSteps(x: number) {
  const climbed = treadsClimbed(steps, x, 0) + 0.5
  const risen = roundedRamp(climbed) - roundedRamp(climbed - steps.stepCount)
  return steps.lowLevel + (risen / steps.stepCount) * (TERRACE_LEVEL - steps.lowLevel)
}

export function standOnTerraceSteps(figure: Figure) {
  figure.y = levelOnTerraceSteps(figure.x)
  figure.ground = besideSteps
  figure.flight = figure.x < 9.9 ? steps : undefined
}
