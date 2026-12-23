import type { Physique } from '../../../../alfama-tram/people/physique'
import { createTorsoShape } from '../tailoring/torsoShape'
import type { TorsoKnots } from '../tailoring/torsoShape'
import { fitToNeck } from '../neckFit'
import type { NeckFit } from '../neckFit'

const bust = { height: 1.216, spread: 0.45, size: 0.068, fullness: 0.036 }

const blouse: TorsoKnots = {
  side: [[0.95, 0.158], [1.05, 0.128], [1.14, 0.131], [1.24, 0.142], [1.33, 0.144], [1.383, 0.14], [1.407, 0.124], [1.424, 0.1], [1.44, 0.076]],
  front: [[0.95, 0.128], [1.05, 0.114], [1.14, 0.111], [1.24, 0.113], [1.33, 0.101], [1.385, 0.08], [1.415, 0.065], [1.437, 0.053]],
  back: [[0.95, 0.122], [1.05, 0.092], [1.14, 0.097], [1.24, 0.109], [1.34, 0.106], [1.39, 0.09], [1.42, 0.072], [1.44, 0.059]],
  depth: [[1.28, 0], [1.42, -0.009], [1.46, -0.011]],
  bust,
}

const jacket: TorsoKnots = {
  side: [[0.775, 0.2], [0.84, 0.193], [0.92, 0.183], [1, 0.16], [1.06, 0.145], [1.14, 0.147], [1.24, 0.156], [1.33, 0.158], [1.385, 0.153], [1.41, 0.137], [1.427, 0.111], [1.441, 0.087]],
  front: [[0.775, 0.164], [0.84, 0.158], [0.92, 0.149], [1, 0.136], [1.06, 0.128], [1.14, 0.126], [1.24, 0.127], [1.33, 0.112], [1.385, 0.091], [1.415, 0.076], [1.438, 0.063]],
  back: [[0.775, 0.172], [0.84, 0.168], [0.92, 0.155], [1, 0.127], [1.06, 0.11], [1.14, 0.113], [1.24, 0.124], [1.33, 0.122], [1.385, 0.105], [1.415, 0.088], [1.438, 0.075]],
  depth: [[1.28, 0], [1.42, -0.009], [1.46, -0.011]],
  bust,
}

export const createGracaShapes = (physique: Physique, neck: NeckFit) => ({
  neck,
  blouse: createTorsoShape(physique, fitToNeck(blouse, neck, physique, 1.466, 0.002, 0.005)),
  jacket: createTorsoShape(physique, fitToNeck(jacket, neck, physique, 1.47, 0.0095, 0.009)),
})

export type GracaShapes = ReturnType<typeof createGracaShapes>
