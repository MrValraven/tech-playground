import type { createShadeCollector } from '../../../../components/portrait/jewellery/contactShade'
import type { MetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import { createLathe, createSphere, placePart } from '../../../../components/portrait/jewellery/meshParts'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { UNMOVED, add, placementFrom, scaled } from '../../../../components/portrait/sculpt/vectors'
import { projectToSkin, skinNormal } from '../sculpt/figureField'

const BALL_RADIUS = 0.0148
const SEAT_HEIGHT = 0.0112
const STUD_PLACES = [
  [0.522, -0.05],
  [0.166, -0.062],
] as const

export function forgeEyeStuds(metals: MetalCollector, shades: ReturnType<typeof createShadeCollector>) {
  for (const [side, height] of STUD_PLACES) {
    const skinPoint = projectToSkin(side, height, 1)
    const outward = skinNormal(...skinPoint)
    const centre = add(skinPoint, scaled(outward, SEAT_HEIGHT))
    metals.add(placePart(createSphere(BALL_RADIUS, 30, 22), { ...UNMOVED, origin: centre }), scaled(outward, 0.7) as Point, { hammering: 0 })
    const post = createLathe({ profile: [[0.0001, -0.01], [0.0068, -0.01], [0.0068, 0.004], [0.0001, 0.004]], segments: 16 })
    metals.add(placePart(post, placementFrom(skinPoint, outward, [0, 1, 0.1])), outward, { hammering: 0, creviceAt: () => 0.7 })
    shades.addShape(
      placementFrom(centre, [0, 1, 0], outward),
      { length: 0, halfWidth: BALL_RADIUS * 1.6, halfThickness: SEAT_HEIGHT },
      (across, upward) => Math.hypot(across, upward) - BALL_RADIUS * 0.95,
      0.62,
    )
  }
}
