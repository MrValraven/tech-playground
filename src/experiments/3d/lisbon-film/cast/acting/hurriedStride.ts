import type { Figure } from '../../../alfama-tram/people/figure'
import { hurryOf } from './carriage'

const SHORTENED = 0.13

export function shortenHurriedSteps(figure: Figure) {
  const naturalLength = figure['strideLength'].bind(figure)
  figure['strideLength'] = () => naturalLength() * (1 - SHORTENED * hurryOf(figure) * (1 - figure['stairShare']))
  return figure
}
