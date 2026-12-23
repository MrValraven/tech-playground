import { ExtrudeGeometry, Path, PlaneGeometry, Shape, Vector3 } from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  createBodyPlanShape,
  createCenteredHole,
  createCenteredShape,
  createPlateGeometry,
  createRoundedShape,
  createSlabGeometry,
  createWrapGeometry,
} from './bodyGeometry'
import { BODY, LENS_AXIS } from './dimensions'
import {
  createExposureDialTexture,
  createPlainTextTexture,
  createShutterSpeedDialTexture,
} from './engravings'
import { createCoatedGlass, createEngravingMaterial, createPrintedMaterial } from './finishes'
import { createKnurledRingGeometry, createTubeGeometry, createTurnedGeometry } from './turnedGeometry'

const MOUNT_HOLE_RADIUS = 2.3

export const HOUSING = { left: -1.25, right: BODY.halfWidth, front: BODY.halfDepth + 0.02 }

function createShoeGeometry() {
  const railProfile = new Shape()
  railProfile.moveTo(-1.02, 0)
  railProfile.lineTo(1.02, 0)
  railProfile.lineTo(1.02, 0.3)
  railProfile.lineTo(0.68, 0.3)
  railProfile.lineTo(0.68, 0.23)
  railProfile.lineTo(0.94, 0.23)
  railProfile.lineTo(0.94, 0.07)
  railProfile.lineTo(-0.94, 0.07)
  railProfile.lineTo(-0.94, 0.23)
  railProfile.lineTo(-0.68, 0.23)
  railProfile.lineTo(-0.68, 0.3)
  railProfile.lineTo(-1.02, 0.3)
  railProfile.closePath()
  const geometry = new ExtrudeGeometry(railProfile, {
    depth: 1.72,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 1,
  })
  geometry.translate(0, 0, -0.86)
  return toCreasedNormals(geometry, 0.4)
}

function createFramedShape(width: number, height: number, radius: number, border: number) {
  const shape = createCenteredShape(width, height, radius)
  shape.holes.push(createCenteredHole(width - border * 2, height - border * 2, Math.max(radius - border, 0.02)))
  return shape
}

function createLeverGeometry() {
  const lever = new Shape()
  lever.absarc(0, 0, 0.3, 0.35, Math.PI - 0.35, false)
  lever.lineTo(-0.17, -1.12)
  lever.absarc(0, -1.12, 0.17, Math.PI, Math.PI * 2, false)
  lever.closePath()
  return createSlabGeometry(lever, 0, 0.16, 0.04)
}

function createThroatBaffleGeometry() {
  const baffle = new Shape().absarc(0, 0, 2.28, 0, Math.PI * 2, false)
  baffle.holes.push(createCenteredHole(3.7, 2.5, 0.1))
  return createSlabGeometry(baffle, 0.72, 0.8, 0)
}

function createSlottedPlan(): Shape {
  const plan = createBodyPlanShape(0.35)
  plan.holes.push(new Path().absarc(0, 0, 0.3, 0, Math.PI * 2, true))
  return plan
}

function createCurvedPaneGeometry(width: number, height: number) {
  const pane = new PlaneGeometry(width, height, 24, 12)
  const { position, normal } = pane.attributes
  const direction = new Vector3()
  for (let vertex = 0; vertex < position.count; vertex++) {
    direction
      .set(position.getX(vertex) * 0.34, position.getY(vertex) * 0.62 + 0.12, 1)
      .normalize()
    normal.setXYZ(vertex, direction.x, direction.y, direction.z)
  }
  return pane
}

export function createBodyGeometries() {
  const wrap = { lensX: LENS_AXIS.x, lensY: LENS_AXIS.y, holeRadius: MOUNT_HOLE_RADIUS }
  return {
    wrapOutside: createWrapGeometry({ ...wrap, offset: 0, isInside: false }),
    wrapInside: createWrapGeometry({ ...wrap, offset: -0.14, isInside: true }),
    bottomPlate: createPlateGeometry(createBodyPlanShape(-0.03), 0, BODY.wrapBottom, 0.12),
    bottomLiner: createPlateGeometry(createSlottedPlan(), BODY.wrapBottom, BODY.wrapBottom + 0.05, 0),
    topDeck: createPlateGeometry(createBodyPlanShape(-0.03), BODY.wrapTop, BODY.deckTop, 0.1),
    topSeam: createPlateGeometry(createBodyPlanShape(0.03), BODY.wrapTop - 0.05, BODY.wrapTop + 0.02, 0),
    housing: createPlateGeometry(
      createRoundedShape({
        left: HOUSING.left,
        right: HOUSING.right,
        bottom: -HOUSING.front,
        top: HOUSING.front,
        radius: BODY.cornerRadius,
        leftRadius: 0.5,
      }),
      BODY.deckTop - 0.12,
      BODY.housingTop,
      0.13
    ),
    mountFlange: createTurnedGeometry([
      [2.02, 1.3],
      [2.48, 1.3],
      [2.52, 1.5],
      [2.52, 1.8],
      [2.48, 1.84],
      [2.14, 1.84],
      [2.02, 1.72],
    ]),
    throat: createTubeGeometry({ innerRadius: 2.05, outerRadius: 2.28, back: 0.72, front: 1.4 }),
    baffle: createThroatBaffleGeometry(),
    finderFrame: createSlabGeometry(createFramedShape(1.86, 0.98, 0.2, 0.13), 0, 0.09, 0.03),
    rangefinderFrame: createTubeGeometry({ innerRadius: 0.2, outerRadius: 0.32, back: 0, front: 0.09, chamfer: 0.03 }),
    eyepieceFrame: createSlabGeometry(createFramedShape(1.9, 0.92, 0.3, 0.2), 0, 0.22, 0.07),
    finderPane: createCurvedPaneGeometry(1.64, 0.76),
    eyepiecePane: createCurvedPaneGeometry(1.54, 0.56),
    lever: createLeverGeometry(),
    shoe: createShoeGeometry(),
    speedDial: createKnurledRingGeometry({ innerRadius: 0, outerRadius: 0.95, toothDepth: 0.055, teeth: 64, back: 0.06, front: 0.56, chamfer: 0.045 }),
    exposureDial: createKnurledRingGeometry({ innerRadius: 0, outerRadius: 0.66, toothDepth: 0.05, teeth: 48, back: 0.05, front: 0.42, chamfer: 0.04 }),
    dialSkirt: createTubeGeometry({ innerRadius: 0.1, outerRadius: 1.02, back: -0.02, front: 0.07, chamfer: 0.025 }),
    releaseCollar: createKnurledRingGeometry({ innerRadius: 0.31, outerRadius: 0.52, toothDepth: 0.04, teeth: 40, back: 0, front: 0.22, chamfer: 0.035 }),
    releaseButton: createTurnedGeometry([
      [0, -0.1],
      [0.27, -0.1],
      [0.27, 0.27],
      [0.23, 0.31],
      [0.16, 0.28],
      [0.08, 0.262],
      [0, 0.255],
    ]),
  }
}

export function createBodyMaterials() {
  return {
    speedFace: createPrintedMaterial(createShutterSpeedDialTexture(), 0.4, 0.3),
    exposureFace: createPrintedMaterial(createExposureDialTexture(), 0.4, 0.3),
    serial: createEngravingMaterial(createPlainTextTexture('No. 04218', 512, 96, '#17171a')),
    serialLight: createEngravingMaterial(createPlainTextTexture('No. 04218', 512, 96, '#f4f1ea')),
    finderGlass: createCoatedGlass('#8a62ff', '#150f2c', 0.35),
    rangefinderGlass: createCoatedGlass('#ff9e4a', '#2a1206', 0.35),
  }
}

export function disposeBodyMaterials(materials: ReturnType<typeof createBodyMaterials>) {
  const { finderGlass, rangefinderGlass, ...printed } = materials
  finderGlass.dispose()
  rangefinderGlass.dispose()
  Object.values(printed).forEach(material => {
    material.map?.dispose()
    material.dispose()
  })
}
