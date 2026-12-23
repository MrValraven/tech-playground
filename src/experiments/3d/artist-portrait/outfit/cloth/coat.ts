import { bakeSymmetricField, withArms } from '../../../../../components/portrait/cloth/bodyCollision'
import type { CollisionBody } from '../../../../../components/portrait/cloth/bodyCollision'
import { refineCloth } from '../../../../../components/portrait/cloth/clothMesh'
import type { ClothMesh } from '../../../../../components/portrait/cloth/clothMesh'
import { createRelaxation } from '../../../../../components/portrait/cloth/clothRelaxation'
import { createGrowthNoise } from '../../../../../components/portrait/cloth/growthNoise'
import { bump, mix, polyline, smoothUnion, smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import type { DistanceField } from '../../../../../components/portrait/sculpt/fieldMath'
import { createRandom } from '../../../../../components/portrait/sculpt/random'
import { COAT_CELL, COAT_CUT, COAT_PANELS, cutCoat, liftedArm, SLEEVE_ARM_RADII } from './coatPattern'
import { POCKET, POCKET_PLACES } from './pocketPlaces'

const ARM_LIFT = 1
export const FIELD_BOUNDS = { low: [0, -8.6, -1.9], high: [2.8, -1.2, 1.9], cell: 0.1 } as const
const SLEEVE_COLLAPSE = 0.0004
const BACK_COLLAPSE = 0.0005
const SHOULDER_ALLOWANCE = 0.035
const HIP_ALLOWANCE = 0.03

const growthNoise = createGrowthNoise(93)

function growCoat(panel: number, across: number, along: number, isAlong: boolean) {
  if (panel === COAT_PANELS.band) return 1
  const side = Math.abs(across)
  const down = Math.abs(along)
  const isBody = panel === COAT_PANELS.body
  const calmShoulder = smoothstep(0.6, 1.8, down + Math.max(side - 1.8, 0))
  const calmPocket = isBody ? 1 - pocketNearness(across, along) : 1
  const crumple = growthNoise(across * 1.5, along * 1.5) * 0.6 + growthNoise(across * 3.4 + 9, along * 3.4) * 0.4
  const frontPull = isBody ? 0.025 * smoothstep(0.25, 0, side - COAT_CUT.frontEdge) : 0
  const sleevePull = 0.05 * smoothstep(0.16, 0, Math.abs(side - COAT_CUT.sleeve))
  const flareRoom = along > 0 ? smoothstep(1, 1.7, side) : 1
  const hemFlare = isBody && !isAlong ? 0.2 * smoothstep(0.9, 5, down) * flareRoom : 0
  const sleeveFullness = !isBody && isAlong ? 0.05 * smoothstep(COAT_CUT.sleeve, 3.2, side) : 0
  const elbowSlack = !isBody && !isAlong ? 0.12 * bump(side, 4.2, 0.9) : 0
  return 1 + (0.13 * crumple + 0.015 + hemFlare + sleeveFullness + elbowSlack) * calmShoulder * calmPocket - frontPull - sleevePull
}

function pocketNearness(across: number, along: number) {
  let nearness = 0
  for (const place of POCKET_PLACES) {
    const outside = Math.hypot(
      Math.max(place.across - across, across - place.across - POCKET.width, 0),
      Math.max(place.along - along, along - place.along - POCKET.height, 0),
    )
    nearness = Math.max(nearness, smoothstep(0.16, 0.02, outside))
  }
  return nearness
}

function bendCoat(fabricSoftness: number, bandSoftness: number) {
  return (panel: number, across: number, along: number) => {
    if (panel === COAT_PANELS.band) return bandSoftness
    return panel === COAT_PANELS.body ? mix(fabricSoftness, 2e-5, pocketNearness(across, along)) : fabricSoftness
  }
}

interface PointTraits {
  order: Float32Array
  clearances: Float32Array
  ceilings: Float32Array
  grips: Float32Array
  holds: Float32Array
}

function readTraits(mesh: ClothMesh): PointTraits {
  const pointCount = mesh.positions.length / 3
  const order = new Float32Array(pointCount)
  const clearances = new Float32Array(pointCount).fill(0.05)
  const ceilings = new Float32Array(pointCount).fill(Infinity)
  const grips = new Float32Array(pointCount).fill(0.25)
  const holds = new Float32Array(pointCount)
  for (let corner = 0; corner < mesh.quads.length; corner++) {
    const point = mesh.quads[corner]
    const sheetPoint = mesh.sheetQuads[corner]
    const across = Math.abs(mesh.sheetPatterns[sheetPoint * 2])
    const along = mesh.sheetPatterns[sheetPoint * 2 + 1]
    const panel = mesh.quadPanels[corner >> 2]
    if (panel === COAT_PANELS.band) {
      const fromNape = Math.abs(along)
      order[point] = Math.max(fromNape - 1, 0)
      if (fromNape < 1.5) ceilings[point] = 0.085
      if (fromNape < 1.1) holds[point] = 0.02
      continue
    }
    order[point] = Math.abs(along) + Math.max(across - 1.5, 0)
    if (panel === COAT_PANELS.body && across < 1.5) {
      if (along > -1.3 && along < 0.35) ceilings[point] = 0.085
    }
    if (ceilings[point] !== Infinity) continue
    if (panel === COAT_PANELS.sleeve) {
      ceilings[point] = 0.2 + 0.55 * smoothstep(2.4, 6, across)
      grips[point] = SLEEVE_COLLAPSE
    } else if (along < -1.3) {
      ceilings[point] = 0.12
      grips[point] = BACK_COLLAPSE * smoothstep(-1.3, -2.6, along)
    }
  }
  return { order, clearances, ceilings, grips, holds }
}

const OPENING_PUSH = 0.0011

function createFrontOpener(mesh: ClothMesh) {
  const edgePoints = new Set<number>()
  for (let corner = 0; corner < mesh.quads.length; corner++) {
    const sheetPoint = mesh.sheetQuads[corner]
    if (mesh.quadPanels[corner >> 2] === COAT_PANELS.band && Math.abs(mesh.sheetPatterns[sheetPoint * 2 + 1]) > 1.6) edgePoints.add(mesh.quads[corner])
  }
  const points = Int32Array.from(edgePoints)
  const { positions } = mesh
  return () => {
    for (const point of points) {
      const side = positions[point * 3] < 0 ? -1 : 1
      const reach = Math.abs(positions[point * 3])
      const goal = 0.5 + 0.34 * smoothstep(-2.8, -6.5, positions[point * 3 + 1])
      if (reach < goal) positions[point * 3] += side * Math.min(goal - reach, OPENING_PUSH)
    }
  }
}

export function relaxCoat(bareTorso: CollisionBody, trouserField: DistanceField) {
  const random = createRandom(41)
  const torso = bakeSymmetricField(
    (x, y, z, index) => Math.min(bareTorso.values[index] - SHOULDER_ALLOWANCE, trouserField(x, y, z) - HIP_ALLOWANCE),
    FIELD_BOUNDS,
  )
  const normal = new Float32Array(3)
  let mesh = cutCoat((x, y, z) => torso.sample(x, y, z, normal), ARM_LIFT, () => random() - 0.5)
  let joints = liftedArm(ARM_LIFT)
  const movingBody = withArms(torso, () => joints, SLEEVE_ARM_RADII)
  const settle = { gravity: 14, friction: 0.6, drag: 1.6, growthAt: growCoat }
  const coarse = createRelaxation({
    mesh,
    body: movingBody,
    ...readTraits(mesh),
    ...settle,
    pairRefreshSteps: 5,
    layerGap: COAT_CELL * 0.95,
    softness: { shear: 1.2e-4, bendAt: bendCoat(1.8e-3, 4e-5) },
  })
  const loweringSteps = 330
  const openCoarseFronts = createFrontOpener(mesh)
  coarse.advance(480, movingBody, step => {
    openCoarseFronts()
    joints = liftedArm(ARM_LIFT * smoothstep(loweringSteps, 20, step))
  })

  mesh = refineCloth(mesh)
  const restingArm = liftedArm(0)
  const still = bakeSymmetricField(
    (x, y, z, index) => smoothUnion(torso.values[index], polyline(x, y, z, restingArm, SLEEVE_ARM_RADII, 0.15), 0.12),
    FIELD_BOUNDS,
  )
  const fine = createRelaxation({
    mesh,
    body: still,
    ...readTraits(mesh),
    ...settle,
    pairRefreshSteps: 5,
    layerGap: COAT_CELL * 0.5,
    softness: { shear: 1e-4, bendAt: bendCoat(2.4e-3, 1e-5) },
  })
  fine.advance(320, still, createFrontOpener(mesh))

  mesh = refineCloth(mesh)
  const finest = createRelaxation({
    mesh,
    body: still,
    ...readTraits(mesh),
    ...settle,
    pairRefreshSteps: 5,
    layerGap: 0.065,
    softness: { shear: 1e-4, bendAt: bendCoat(1.6e-3, 1e-5) },
  })
  finest.advance(60, still, createFrontOpener(mesh))
  return { mesh, under: torso }
}
