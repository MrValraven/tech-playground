import { bakeSymmetricField, withArms } from '../../../../../components/portrait/cloth/bodyCollision'
import type { CollisionBody } from '../../../../../components/portrait/cloth/bodyCollision'
import { refineCloth } from '../../../../../components/portrait/cloth/clothMesh'
import type { ClothMesh } from '../../../../../components/portrait/cloth/clothMesh'
import { createRelaxation } from '../../../../../components/portrait/cloth/clothRelaxation'
import { createGrowthNoise } from '../../../../../components/portrait/cloth/growthNoise'
import { bump, smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import type { DistanceField } from '../../../../../components/portrait/sculpt/fieldMath'
import { createRandom } from '../../../../../components/portrait/sculpt/random'
import { bodyEase, cutShirt, distanceFromNeckline, liftedArm, SHIRT_ARM_RADII, SHIRT_CELL, SHIRT_CUT, SHIRT_PANELS } from './shirtPattern'
import { ironCloth } from './ironing'
import { FIELD_BOUNDS } from './torso'

const ARM_LIFT = 0.9
const LOWERING_STEPS = 300
const HIP_ALLOWANCE = 0.06

const growthNoise = createGrowthNoise(29)

function growShirt(panel: number, across: number, along: number, isAlong: boolean) {
  const side = Math.abs(across)
  const down = Math.abs(along)
  const isBody = panel === SHIRT_PANELS.body
  const calmShoulder = smoothstep(0.7, 1.9, down + Math.max(side - 1.9, 0))
  const calmPlacket = isBody && along > 0 ? smoothstep(0.1, 0.5, side) : 1
  const crumple = growthNoise(across * 1.3, along * 1.3) * 0.65 + growthNoise(across * 3 + 9, along * 3) * 0.35
  const seamPull = 0.04 * smoothstep(0.16, 0, Math.abs(side - SHIRT_CUT.sleeve))
  const sleeveFullness = !isBody && isAlong ? 0.04 * smoothstep(SHIRT_CUT.sleeve, 3.2, side) : 0
  const ease = isBody && !isAlong ? bodyEase(along) : 0
  const elbowSlack = !isBody && !isAlong ? 0.1 * bump(side, 4.7, 0.9) : 0
  return 1 + (0.12 * crumple + 0.024 + sleeveFullness + elbowSlack) * calmShoulder * calmPlacket + ease - seamPull
}

function readTraits(mesh: ClothMesh) {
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
    order[point] = Math.abs(along) + Math.max(across - 1.5, 0)
    if (mesh.quadPanels[corner >> 2] === SHIRT_PANELS.body && along > -0.7 && along < SHIRT_CUT.opening + 0.05) {
      holds[point] = 0.1 * smoothstep(0.42, 0.05, distanceFromNeckline(across, along)) * smoothstep(-0.7, -0.3, along)
    }
    if (mesh.quadPanels[corner >> 2] === SHIRT_PANELS.sleeve) {
      ceilings[point] = 0.16 + 0.3 * smoothstep(2.6, 6, across)
      grips[point] = 0.0006
    } else if (across < 1.6 && along > -1 && along < 0.9) {
      ceilings[point] = 0.075 + 0.02 * smoothstep(0.7, 1.6, across)
      grips[point] = 0.2 * smoothstep(1.6, 1.3, across)
    } else if (along > 0.9 && along < 2 && across < 0.8) {
      ceilings[point] = 0.09
      grips[point] = 0.02
    } else if (along < -1) {
      ceilings[point] = 0.12
      grips[point] = 0.0005 * smoothstep(-1, -2.4, along)
    }
  }
  return { order, clearances, ceilings, grips, holds }
}

function bendShirt(softness: number) {
  return (panel: number, across: number, along: number) => {
    const isFacing = panel === SHIRT_PANELS.body && along > -0.3 && along < SHIRT_CUT.opening + 0.3
    const stiffened = isFacing ? smoothstep(0.55, 0.25, distanceFromNeckline(Math.abs(across), along)) : 0
    const placket = panel === SHIRT_PANELS.body && along > 0 ? 0.8 * smoothstep(0.4, 0.3, Math.abs(across)) : 0
    return softness * (1 - 0.985 * Math.max(stiffened, placket))
  }
}

function pressOntoBody({ positions }: ClothMesh, holds: Float32Array, body: CollisionBody) {
  const normal = new Float32Array(3)
  for (let round = 0; round < 3; round++) {
    holds.forEach((hold, point) => {
      if (hold === 0) return
      const offset = point * 3
      const distance = body.sample(positions[offset], positions[offset + 1], positions[offset + 2], normal)
      for (let axis = 0; axis < 3; axis++) positions[offset + axis] -= normal[axis] * (distance - 0.055)
    })
  }
}

export function relaxShirt(torso: CollisionBody, bareBody: CollisionBody, trouserField: DistanceField) {
  const random = createRandom(23)
  const overTrousers = (body: CollisionBody) =>
    bakeSymmetricField((x, y, z, index) => Math.min(body.values[index], trouserField(x, y, z) - HIP_ALLOWANCE), FIELD_BOUNDS)
  const armless = overTrousers(torso)
  const still = overTrousers(bareBody)
  const normal = new Float32Array(3)
  const cut = cutShirt((x, y, z) => armless.sample(x, y, z, normal), ARM_LIFT, () => random() - 0.5)
  let joints = liftedArm(ARM_LIFT)
  const movingBody = withArms(armless, () => joints, SHIRT_ARM_RADII)
  const settle = { gravity: 13, friction: 0.5, drag: 1.7, growthAt: growShirt, pairRefreshSteps: 9 }

  let mesh = cut.mesh
  pressOntoBody(mesh, readTraits(mesh).holds, armless)
  const settleRound = (body: CollisionBody, layerGap: number, bendSoftness: number, shear: number) =>
    createRelaxation({ mesh, body, ...readTraits(mesh), ...settle, layerGap, softness: { shear, bendAt: bendShirt(bendSoftness) } })

  settleRound(movingBody, SHIRT_CELL * 0.8, 1.6e-3, 1.2e-4).advance(430, movingBody, step => {
    joints = liftedArm(ARM_LIFT * smoothstep(LOWERING_STEPS, 20, step))
  })
  mesh = refineCloth(mesh)
  settleRound(still, SHIRT_CELL * 0.46, 2.2e-3, 1e-4).advance(280)
  mesh = refineCloth(mesh)
  settleRound(still, 0.06, 1.6e-3, 1e-4).advance(60)
  ironCloth(mesh, 3)
  return { mesh, nape: cut.nape, opening: cut.opening, under: still }
}
