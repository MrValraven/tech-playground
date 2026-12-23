import type { Physique } from '../../../../alfama-tram/people/physique'
import { SIDES } from '../skeleton'
import { smooth } from '../turning'
import { bump } from '../tailoring/curves'
import type { GarmentMesh, Surface } from '../tailoring/garmentMesh'
import { legInfluence } from '../tailoring/influences'
import { createTubeShape, tubeSurface } from '../tailoring/tubes'

const GREY = '#565c67'

const gatherAtCreases =
  (surface: Surface): Surface =>
  (across, along, target) =>
    surface(across + (0.35 * Math.sin(across * Math.PI * 4)) / (Math.PI * 2), along, target)

export function tailorTrousers(mesh: GarmentMesh, physique: Physique) {
  const { scale, knee } = physique
  const shape = createTubeShape(scale, {
    side: [[0.04, 0.0705], [0.2, 0.0665], [0.35, 0.0655], [0.475, 0.068], [0.6, 0.0765], [0.75, 0.089], [0.86, 0.093], [0.95, 0.08], [1.01, 0.068]],
    front: [[0.04, 0.083], [0.2, 0.0745], [0.35, 0.0705], [0.475, 0.0725], [0.6, 0.078], [0.73, 0.087], [0.8, 0.083], [0.86, 0.082], [0.95, 0.092], [1.01, 0.092]],
    back: [[0.04, 0.083], [0.2, 0.0785], [0.35, 0.0755], [0.475, 0.072], [0.6, 0.082], [0.75, 0.106], [0.86, 0.124], [0.95, 0.114], [1.01, 0.092]],
    forward: [[0.04, 0.002], [0.3, -0.006], [0.475, 0], [1.01, 0]],
  })
  for (const side of SIDES) {
    mesh.sheet({
      joints: legInfluence(physique, side),
      color: GREY,
      fabric: 'flannel',
      columns: 32,
      rows: 34,
      isClosed: true,
      crease: (_across, along) => 0.12 + 0.6 * bump(along, 0.45, 0.05) + 0.75 * bump(along, 0.05, 0.05),
      drape: (_across, along) => 0.25 * bump(along, 0.7, 0.2),
      surface: gatherAtCreases(tubeSurface(shape, physique.hipSpread, side, (angle, height) => {
        const fromFront = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)))
        const fromBack = Math.PI - fromFront
        const pressed = 1 - smooth(height, 0.72 * scale, 0.9 * scale)
        const sharp = 0.0075 * Math.exp(-fromFront / 0.11) + 0.0055 * Math.exp(-fromBack / 0.11)
        const breaking = 0.0035 * Math.sin((height / scale) * 120) * bump(height, 0.075 * scale, 0.03 * scale) * bump(fromFront, 0.3, 0.8)
        const behindKnee = 0.002 * Math.sin((height / scale) * 150) * bump(height, knee, 0.04 * scale) * bump(fromBack, 0, 0.8)
        return sharp * pressed + breaking + behindKnee
      })),
      weaveSize: [0.4, 1],
      thickness: 0.0035,
      rolled: ['bottom'],
    })
  }
}

