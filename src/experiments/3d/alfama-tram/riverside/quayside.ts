import { Matrix4, Mesh, Vector3, Vector4 } from 'three'
import { finishes } from '../finishes'
import { block, createPartCollector, placeAt } from '../geometryKit'
import type { FinishName } from '../finishes'
import { QUAY, RIVER } from '../neighbourhood'
import { createRandom, pickFrom, randomBetween } from '../random'
import type { RiversideFleet } from './models'
import type { LightField } from './lightField'
import { BOLLARD_HEIGHT, LAMP_HEIGHT, LAMP_TOP } from './quayModels'
import { STAIR, STAIR_STEPS, bollardZ, gearClusters, gearZ, lampXs, lampZ, lifebuoyXs, mooringBollards } from './quayPlan'

const CRATE_COLORS = ['#e7b23b', '#2f7f9a', '#d8553a', '#e8e2d2', '#5b9a72']
const NET_COLORS = ['#2f7d78', '#3a6f9c', '#a3532f']

export const quayLampPositions = lampXs.map(x => new Vector4(x, QUAY.level + LAMP_HEIGHT - 0.1, lampZ, 1))

const raised = (matrix: Matrix4, scale: number) => matrix.scale(new Vector3(scale, scale, scale))

export function furnishQuay(fleet: RiversideFleet, lights: LightField) {
  const random = createRandom(4711)
  const ground = QUAY.level
  fleet.add('zebraCrossing')

  for (const { x, y, z } of quayLampPositions) {
    fleet.add('lampPost', '#ffffff', placeAt(x, ground, z))
    const halo = lights.add({ color: '#ffa347', size: 3.4 })
    lights.set(halo, x, y, z, 1)
    const pool = lights.add({ color: '#ff9a3d', size: 6.2, isPool: true, stretch: 1.2 })
    lights.set(pool, x, ground + 0.05, z - 0.9, 0.9)
  }

  for (const x of mooringBollards.flat()) fleet.add('bollard', '#ffffff', placeAt(x, ground, bollardZ))
  for (const x of lifebuoyXs) fleet.add('lifebuoyPost', '#ffffff', placeAt(x, ground, bollardZ - 0.05))

  gearClusters.forEach((x, cluster) => {
    const z = gearZ
    const kind = cluster % 3
    if (kind === 0) {
      fleet.add('netHeap', pickFrom(random, NET_COLORS), raised(placeAt(x - 0.55, ground, z, randomBetween(random, -0.12, 0.12)), 0.85))
      for (let tier = 0; tier < 3; tier++) fleet.add('fishCrate', pickFrom(random, CRATE_COLORS), placeAt(x + 0.55, ground + tier * 0.23, z, randomBetween(random, -0.07, 0.07)))
      fleet.add('ropeCoil', '#ffffff', raised(placeAt(x + 1.25, ground, z, 2.2), 0.85))
    } else if (kind === 1) {
      for (const [offset, tier] of [[-0.45, 0], [0.42, 0], [0, 1]]) fleet.add('lobsterPot', '#ffffff', placeAt(x + offset, ground + tier * 0.3, z, randomBetween(random, -0.08, 0.08)))
      fleet.add('floatBuoy', '#ff6a1c', placeAt(x + 1.05, ground + 0.22, z + 0.1))
      fleet.add('floatBuoy', '#e8c02f', placeAt(x - 1.1, ground + 0.22, z))
    } else {
      for (let tier = 0; tier < 2; tier++) {
        for (const offset of [-0.4, 0.38]) fleet.add('fishCrate', pickFrom(random, CRATE_COLORS), placeAt(x + offset, ground + tier * 0.23, z, randomBetween(random, -0.05, 0.05)))
      }
      fleet.add('lobsterPot', '#ffffff', placeAt(x + 1.15, ground, z + 0.05, 1.45))
      fleet.add('ropeCoil', '#ffffff', placeAt(x - 1.1, ground, z, 0.4))
    }
  })

  mooringBollards.flat().forEach((x, index) => {
    if (index % 3 === 1) fleet.add('perchedGull', '#ffffff', placeAt(x, ground + BOLLARD_HEIGHT, bollardZ, index % 2 ? -0.7 : 3.6))
  })
  quayLampPositions.forEach(({ x, z }, index) => {
    if (index % 3 === 1) fleet.add('perchedGull', '#ffffff', placeAt(x, ground + LAMP_TOP, z, index * 1.3))
  })
}

export function createWaterStair() {
  const parts = createPartCollector<FinishName>()
  const { left, landing, run, rise, width } = STAIR
  const wall = QUAY.to
  const base = RIVER.level - 1.1
  parts.add('stone', block(landing, QUAY.level - base, width, left + landing / 2, (QUAY.level + base) / 2, wall + width / 2))
  for (let step = 0; step < STAIR_STEPS; step++) {
    const top = QUAY.level - (step + 1) * rise
    const x = left + landing + (step + 0.5) * run
    const tone = top < RIVER.level + 0.3 ? '#b7b893' : '#f4ece0'
    parts.add('stone', block(run, top - base, width, x, (top + base) / 2, wall + width / 2), { color: tone })
    parts.add('stone', block(run + 0.03, 0.05, width + 0.04, x - 0.015, top - 0.02, wall + width / 2), { color: tone })
  }
  parts.add('stone', block(landing + 0.08, 0.1, width + 0.08, left + landing / 2, QUAY.level - 0.04, wall + width / 2))
  const [{ finish, geometry }] = parts.build()
  const mesh = new Mesh(geometry, finishes[finish])
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
