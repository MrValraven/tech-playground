import { MeshStandardMaterial } from 'three'
import { APERTURE_STOPS, apertureRingAngleAt } from './dimensions'
import {
  createApertureStripTexture,
  createBezelTexture,
  createFocusStripTexture,
  createIndexStripTexture,
} from './engravings'
import { createCoatedGlass, createEngravingMaterial } from './finishes'
import { createKnurledRingGeometry, createLensElementGeometry, createTubeGeometry, createTurnedGeometry } from './turnedGeometry'
import type { ProfilePoint } from './turnedGeometry'

export const STRIPS = {
  aperture: { radius: 2.755, width: 0.52, center: 2.56 },
  focus: { radius: 2.805, width: 0.8, center: 3.93 },
  index: { radius: 2.605, width: 0.18, center: 2.14 },
}

export const LAST_STOP = APERTURE_STOPS.length - 1
export const apertureRingStartAngle = apertureRingAngleAt(3)

const threadProfile: ProfilePoint[] = Array.from({ length: 6 }, (_, ridge): ProfilePoint => [
  ridge % 2 === 0 ? 2.52 : 2.46,
  5.44 - ridge * 0.05,
])

export function createLensGeometries() {
  return {
    frontBarrel: createTurnedGeometry([
      [2.42, 4.5],
      [2.62, 4.5],
      [2.66, 4.54],
      [2.66, 4.86],
      [2.74, 4.94],
      [2.74, 5.12],
      [2.7, 5.16],
      [2.7, 5.2],
      [2.74, 5.24],
      [2.74, 5.42],
      [2.69, 5.48],
      [2.58, 5.48],
      ...threadProfile,
      [2.46, 5.1],
      [2.02, 5.1],
      [2.02, 4.96],
      [2.42, 4.92],
    ]),
    frontHolder: createTurnedGeometry([
      [1.96, 4.44],
      [2.3, 4.44],
      [2.34, 4.48],
      [2.34, 4.72],
      [2.2, 4.76],
      [2.2, 4.86],
      [2.14, 4.9],
      [1.96, 4.86],
    ]),
    frontGlass: createLensElementGeometry({ radius: 1.98, frontRim: 4.72, backRim: 4.6, frontBulge: 0.5, backBulge: 0.16 }),
    middleHolder: createTurnedGeometry([
      [1.72, 3.36],
      [2.1, 3.36],
      [2.14, 3.4],
      [2.14, 3.62],
      [2.3, 3.64],
      [2.34, 3.68],
      [2.34, 3.92],
      [2.22, 3.94],
      [2.22, 4],
      [2.34, 4.02],
      [2.34, 4.3],
      [2.3, 4.34],
      [1.82, 4.34],
      [1.72, 4.2],
    ]),
    middleGlassFront: createLensElementGeometry({ radius: 1.78, frontRim: 4.02, backRim: 3.92, frontBulge: 0.34, backBulge: -0.14 }),
    middleGlassBack: createLensElementGeometry({ radius: 1.72, frontRim: 3.72, backRim: 3.5, frontBulge: -0.1, backBulge: 0.18 }),
    focusSleeve: createTubeGeometry({ innerRadius: 2.46, outerRadius: 2.8, back: 3.02, front: 4.46 }),
    focusRearKnurl: createKnurledRingGeometry({ innerRadius: 2.6, outerRadius: 2.95, toothDepth: 0.09, teeth: 110, back: 3.06, front: 3.5 }),
    focusFrontKnurl: createKnurledRingGeometry({ innerRadius: 2.6, outerRadius: 2.9, toothDepth: 0.08, teeth: 110, back: 4.34, front: 4.48, chamfer: 0.04 }),
    apertureSleeve: createTubeGeometry({ innerRadius: 2.46, outerRadius: 2.75, back: 2.26, front: 2.98 }),
    apertureKnurl: createKnurledRingGeometry({ innerRadius: 2.6, outerRadius: 2.86, toothDepth: 0.1, teeth: 84, back: 2.82, front: 3, chamfer: 0.04 }),
    rearHolder: createTurnedGeometry([
      [1.42, 1.62],
      [1.6, 1.62],
      [1.64, 1.66],
      [1.64, 2.1],
      [1.84, 2.14],
      [1.88, 2.18],
      [1.88, 2.34],
      [1.76, 2.36],
      [1.76, 2.62],
      [1.72, 2.66],
      [1.5, 2.66],
      [1.42, 2.5],
    ]),
    rearGlassFront: createLensElementGeometry({ radius: 1.46, frontRim: 2.42, backRim: 2.3, frontBulge: 0.16, backBulge: -0.12 }),
    rearGlassBack: createLensElementGeometry({ radius: 1.44, frontRim: 1.92, backRim: 1.76, frontBulge: 0.12, backBulge: -0.26 }),
    mountPlate: createTurnedGeometry([
      [1.95, 1.86],
      [2.5, 1.86],
      [2.54, 1.9],
      [2.6, 1.98],
      [2.6, 2.22],
      [2.56, 2.26],
      [1.95, 2.26],
    ]),
    mountSleeve: createTubeGeometry({ innerRadius: 1.92, outerRadius: 2.04, back: 1.42, front: 1.88 }),
  }
}

export function createLensMaterials() {
  const engravedBezel = createEngravingMaterial(createBezelTexture())
  return {
    apertureStrip: createEngravingMaterial(
      createApertureStripTexture(STRIPS.aperture.radius, STRIPS.aperture.width)
    ),
    focusStrip: createEngravingMaterial(createFocusStripTexture(STRIPS.focus.radius, STRIPS.focus.width)),
    indexStrip: createEngravingMaterial(createIndexStripTexture(STRIPS.index.radius, STRIPS.index.width)),
    bezel: engravedBezel,
    violetGlass: createCoatedGlass('#b04dff'),
    greenGlass: createCoatedGlass('#35e08a', '#0b1a1c', 0.04, 1.3),
    amberGlass: createCoatedGlass('#ff9a3d', '#0b1a1c', 0.04, 0.9),
    blueGlass: createCoatedGlass('#4d7bff'),
  }
}

type LensMaterials = ReturnType<typeof createLensMaterials>

export function disposeLensMaterials(materials: LensMaterials) {
  Object.values(materials).forEach(material => {
    if (material instanceof MeshStandardMaterial) material.map?.dispose()
    material.dispose()
  })
}
