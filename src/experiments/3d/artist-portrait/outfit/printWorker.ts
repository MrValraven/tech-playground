import { pressCreases } from '../../../../components/portrait/cloth/linenCreases'
import { deliverWork } from '../../../../components/portrait/workshop/workerTask'
import type { OutfitName } from '../figure/palette'
import { paintCutouts } from './prints/cutoutsPrint'
import { paintGarden } from './prints/gardenPrint'
import { paintSmock } from './prints/smockPrint'

export type PaintedPrints = Record<OutfitName | 'creases', Uint8ClampedArray<ArrayBuffer>>

const prints: PaintedPrints = {
  creases: pressCreases(),
  cutouts: paintCutouts(),
  garden: paintGarden(),
  smock: paintSmock(),
}
deliverWork(prints)
