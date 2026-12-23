import { smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { SculptedHead } from '../../../../components/portrait/sculpt/figure'
import { deliverWork } from '../../../../components/portrait/workshop/workerTask'
import { growBrows, growLashes, sculptHead } from './figureField'

const isAboveNeckline = (side: number, y: number) => y > -2.75 - 0.25 * smoothstep(0.7, 0.1, side) && side < 1.25

const head: SculptedHead = { skin: sculptHead({ isShown: isAboveNeckline }), brows: growBrows(), lashes: growLashes() }
deliverWork(head)
