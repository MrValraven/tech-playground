import { block } from '../geometryKit'
import { RIVERSIDE_ROAD } from '../neighbourhood'
import { crossing } from './crossing'
import { createPaintCollector } from './paintKit'

const STRIPE = { width: 0.42, gap: 0.42, lift: 0.012 }
const KERB_CLEARANCE = 0.35

export function createZebraCrossing() {
  const paint = createPaintCollector()
  const from = RIVERSIDE_ROAD.from + KERB_CLEARANCE
  const room = RIVERSIDE_ROAD.to - KERB_CLEARANCE - from
  const pitch = STRIPE.width + STRIPE.gap
  const count = Math.floor((room + STRIPE.gap) / pitch)
  const start = from + (room - count * pitch + STRIPE.gap) / 2 + STRIPE.width / 2
  for (let stripe = 0; stripe < count; stripe++) {
    paint.add(block(crossing.halfWidth * 2, STRIPE.lift, STRIPE.width, crossing.x, RIVERSIDE_ROAD.level + STRIPE.lift / 2, start + stripe * pitch), { color: '#efeadd', roughness: 0.7 })
  }
  for (const side of [-1, 1]) {
    const lane = side === -1 ? [RIVERSIDE_ROAD.from + 2.3, RIVERSIDE_ROAD.to - 0.2] : [RIVERSIDE_ROAD.from + 0.2, RIVERSIDE_ROAD.from + 2.2]
    paint.add(block(0.24, STRIPE.lift, lane[1] - lane[0], crossing.x + side * (crossing.halfWidth + 0.5), RIVERSIDE_ROAD.level + STRIPE.lift / 2, (lane[0] + lane[1]) / 2), { color: '#efeadd', roughness: 0.7 })
  }
  return paint.build()
}
