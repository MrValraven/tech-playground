import type { Physique } from '../../../../alfama-tram/people/physique'
import { createTorsoShape } from '../tailoring/torsoShape'
import type { TorsoKnots } from '../tailoring/torsoShape'
import { fitToNeck } from '../neckFit'
import type { NeckFit } from '../neckFit'

const bust = { height: 1.212, spread: 0.44, size: 0.072, fullness: 0.024 }

const bodice: TorsoKnots = {
  side: [[0.86, 0.172], [0.95, 0.163], [1.04, 0.146], [1.12, 0.148], [1.2, 0.155], [1.28, 0.158], [1.345, 0.156], [1.383, 0.149], [1.408, 0.129], [1.425, 0.099], [1.44, 0.074]],
  front: [[0.86, 0.122], [0.95, 0.128], [1.04, 0.121], [1.12, 0.115], [1.2, 0.117], [1.28, 0.115], [1.345, 0.099], [1.39, 0.077], [1.42, 0.06], [1.44, 0.05]],
  back: [[0.86, 0.134], [0.95, 0.124], [1.04, 0.1], [1.12, 0.104], [1.2, 0.114], [1.3, 0.118], [1.36, 0.109], [1.4, 0.09], [1.436, 0.064]],
  depth: [[1.28, 0], [1.42, -0.008], [1.46, -0.011]],
  bust,
}

const cardigan: TorsoKnots = {
  side: [[0.82, 0.187], [0.9, 0.187], [0.98, 0.18], [1.06, 0.168], [1.15, 0.165], [1.25, 0.171], [1.335, 0.17], [1.383, 0.164], [1.41, 0.145], [1.428, 0.112], [1.441, 0.086]],
  front: [[0.82, 0.146], [0.9, 0.144], [0.98, 0.141], [1.06, 0.137], [1.15, 0.13], [1.25, 0.129], [1.335, 0.113], [1.39, 0.091], [1.42, 0.074], [1.438, 0.063]],
  back: [[0.82, 0.156], [0.9, 0.154], [0.98, 0.14], [1.06, 0.124], [1.15, 0.122], [1.25, 0.13], [1.335, 0.126], [1.39, 0.108], [1.42, 0.088], [1.438, 0.074]],
  depth: [[1.28, 0], [1.42, -0.008], [1.46, -0.011]],
  bust: { ...bust, fullness: 0.022 },
}

export const createCelesteShapes = (physique: Physique, neck: NeckFit) => ({
  bodice: createTorsoShape(physique, fitToNeck(bodice, neck, physique, 1.466, 0.001, 0.005)),
  cardigan: createTorsoShape(physique, fitToNeck(cardigan, neck, physique, 1.468, 0.008, 0.008)),
})

export type CelesteShapes = ReturnType<typeof createCelesteShapes>
