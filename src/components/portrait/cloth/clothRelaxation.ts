import type { CollisionBody } from './bodyCollision'
import { linkCloth, projectLinks } from './clothLinks'
import type { FabricGrowth, LinkSoftness } from './clothLinks'
import type { ClothMesh } from './clothMesh'
import { createLayerSpacing } from './layerSpacing'

const STEP_TIME = 1 / 240
const INVERSE_TIME_SQUARED = 1 / (STEP_TIME * STEP_TIME)
const FIRM_GRIP = 0.25
const MAX_TRAVEL = 0.035

export interface RelaxationSettings {
  mesh: ClothMesh
  body: CollisionBody
  order: Float32Array
  clearances: Float32Array
  ceilings?: Float32Array
  grips?: Float32Array
  holds?: Float32Array
  gravity: number
  friction: number
  drag: number
  layerGap: number
  softness: LinkSoftness
  growthAt: FabricGrowth
  pairRefreshSteps: number
}

export function createRelaxation(settings: RelaxationSettings) {
  const { mesh, clearances, ceilings, grips, holds, gravity, friction, layerGap } = settings
  const { positions } = mesh
  const pointCount = positions.length / 3
  const previous = positions.slice()
  const anchors = positions.slice()
  const weights = new Float32Array(positions.length).fill(1)
  const slacks = new Float32Array(pointCount)
  const normal = new Float32Array(3)
  const links = linkCloth(mesh, settings.order, settings.softness, settings.growthAt)
  const spacing = createLayerSpacing(pointCount, layerGap, [links.threads, links.shears, links.bends])
  const keep = Math.exp(-settings.drag * STEP_TIME)
  const fall = gravity * STEP_TIME * STEP_TIME

  const integrate = () => {
    for (let index = 0; index < positions.length; index++) {
      const current = positions[index]
      let travel = (current - previous[index]) * keep
      if (index % 3 === 1) travel -= fall
      travel = travel > MAX_TRAVEL ? MAX_TRAVEL : travel < -MAX_TRAVEL ? -MAX_TRAVEL : travel
      previous[index] = current
      positions[index] = current + travel
    }
  }

  const collide = (body: CollisionBody) => {
    for (let point = 0; point < pointCount; point++) {
      const x = point * 3
      const y = x + 1
      const z = x + 2
      const clearance = clearances[point]
      const ceiling = ceilings ? ceilings[point] : Infinity
      const moveX = positions[x] - previous[x]
      const moveY = positions[y] - previous[y]
      const moveZ = positions[z] - previous[z]
      slacks[point] -= Math.sqrt(moveX * moveX + moveY * moveY + moveZ * moveZ)
      if (slacks[point] > clearance && ceiling === Infinity) continue
      const distance = body.sample(positions[x], positions[y], positions[z], normal)
      slacks[point] = distance
      if (distance > ceiling) {
        const pull = (distance - ceiling) * (grips ? grips[point] : FIRM_GRIP)
        positions[x] -= normal[0] * pull
        positions[y] -= normal[1] * pull
        positions[z] -= normal[2] * pull
      }
      const depth = clearance - distance
      if (depth <= 0) continue
      positions[x] += normal[0] * depth
      positions[y] += normal[1] * depth
      positions[z] += normal[2] * depth
      slacks[point] = clearance
      const slipX = positions[x] - previous[x]
      const slipY = positions[y] - previous[y]
      const slipZ = positions[z] - previous[z]
      const outward = slipX * normal[0] + slipY * normal[1] + slipZ * normal[2]
      const slideX = slipX - normal[0] * outward
      const slideY = slipY - normal[1] * outward
      const slideZ = slipZ - normal[2] * outward
      const slide = Math.sqrt(slideX * slideX + slideY * slideY + slideZ * slideZ) + 1e-9
      const hold = Math.min((depth * friction) / slide, 1)
      positions[x] -= slideX * hold
      positions[y] -= slideY * hold
      positions[z] -= slideZ * hold
    }
  }

  const holdAnchors = () => {
    if (!holds) return
    for (let point = 0; point < pointCount; point++) {
      const strength = holds[point]
      if (strength === 0) continue
      for (let axis = 0; axis < 3; axis++) {
        const index = point * 3 + axis
        positions[index] += (anchors[index] - positions[index]) * strength
      }
    }
  }

  const advance = (steps: number, body = settings.body, beforeStep?: (step: number) => void) => {
    slacks.fill(0)
    for (let step = 0; step < steps; step++) {
      beforeStep?.(step)
      integrate()
      if (layerGap > 0 && step % settings.pairRefreshSteps === 0) spacing.findPairs(positions)
      projectLinks(positions, weights, links.bends, INVERSE_TIME_SQUARED)
      projectLinks(positions, weights, links.shears, INVERSE_TIME_SQUARED)
      if (layerGap > 0) spacing.separate(positions)
      projectLinks(positions, weights, links.threads, INVERSE_TIME_SQUARED)
      holdAnchors()
      collide(body)
    }
  }

  return { advance, anchors, links }
}
