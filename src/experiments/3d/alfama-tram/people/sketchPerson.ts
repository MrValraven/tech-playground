import type { FigureCanvas } from './figureMesh'
import type { Look } from './look'
import type { Physique } from './physique'
import { sketchBody } from './sketchBody'
import { sketchHead } from './sketchHead'
import { sketchBag, sketchHeldItem, sketchUmbrella } from './sketchProps'

export function sketchPerson(canvas: FigureCanvas, physique: Physique, look: Look) {
  sketchBody(canvas, physique, look)
  sketchHead(canvas, physique, look)
  sketchBag(canvas, physique, look)
  sketchHeldItem(canvas, physique, look)
  if (look.umbrella) sketchUmbrella(canvas, look.umbrella, 0.72 + physique.scale * 0.28)
}
