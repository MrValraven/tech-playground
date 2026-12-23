import { DoubleSide, Group, InstancedMesh, Mesh, MeshStandardMaterial } from 'three'
import { finishes } from '../../../alfama-tram/finishes'
import type { FinishName } from '../../../alfama-tram/finishes'
import { lanternLight } from '../../../alfama-tram/lanternLight'
import { pieceDefinitions } from '../../../alfama-tram/pieces'
import { createFarBoats } from './farBoats'
import { createFarShore } from './farShore'
import { createRooftopMap } from './rooftopMap'
import { buildAnnex } from './townAnnex'
import { cullByBox, plantInstances, splitBySide, splitGeometryBySide, splitIntoBlocks } from './townBlocks'
import { createTownGround, townGroundPaint } from './townGround'
import { createTownHouseGeometry } from './townHouseGeometry'
import { planTownHouses } from './townHouses'
import type { TownHouse } from './townHouses'
import { townHousePaint } from './townHouseShader'
import { settleInTown } from './townMaterial'
import type { TownSettings } from './townMaterial'
import { buildTownStreets } from './townStreets'
import { createTownTrees } from './townTrees'

const MOST_HOUSES_IN_ONE_BLOCK = 450
const FRAMES_TO_UPLOAD_EVERYTHING = 3
const DRAWN_AFTER_THE_SET = 10

function createTownFinishes(settings: TownSettings) {
  const borrowed = new Map<FinishName, MeshStandardMaterial>()
  return {
    of(name: FinishName) {
      const known = borrowed.get(name)
      if (known) return known
      const copy = new MeshStandardMaterial().copy(finishes[name])
      borrowed.set(name, settleInTown(copy, settings))
      return copy
    },
    followLamps() {
      for (const [name, copy] of borrowed) {
        copy.emissive.copy(finishes[name].emissive)
        copy.emissiveIntensity = finishes[name].emissiveIntensity
      }
    },
    dispose: () => borrowed.forEach(material => material.dispose()),
  }
}

export function createTown() {
  const annex = buildAnnex()
  const { streets, hills } = planTownHouses()
  const houses = [...streets, ...hills]
  const rooftops = createRooftopMap([...houses, ...annex.footprints])
  const settings: TownSettings = { rooftops: { value: rooftops }, lampShare: lanternLight.share }
  const townFinishes = createTownFinishes(settings)
  const group = new Group()

  buildTownStreets(annex.parts)
  for (const { finish, geometry } of annex.parts.build()) {
    for (const { shape, box } of splitGeometryBySide(geometry)) group.add(cullByBox(new Mesh(shape, townFinishes.of(finish)), box))
  }
  for (const { piece, batch, finish } of annex.instances) {
    const placed = batch.matrices.map((matrix, index) => ({ matrix, color: batch.colors[index] }))
    for (const side of splitBySide(placed, ({ matrix }) => matrix.elements[12])) {
      const matrices = side.map(({ matrix }) => matrix)
      const colors = side.map(({ color }) => color)
      group.add(plantInstances(pieceDefinitions[piece].geometry, townFinishes.of(finish), matrices, colors))
    }
  }

  const houseMaterial = settleInTown(new MeshStandardMaterial({ flatShading: true, side: DoubleSide }), settings, townHousePaint)
  const buildQuarter = (residents: TownHouse[], isDetailed: boolean) => {
    const { geometry, box } = createTownHouseGeometry(residents, isDetailed)
    group.add(cullByBox(new Mesh(geometry, houseMaterial), box))
  }
  for (const side of splitBySide(streets, ({ x }) => x)) buildQuarter(side, true)
  for (const block of splitIntoBlocks(hills, ({ x, z }) => [x, z], MOST_HOUSES_IN_ONE_BLOCK)) buildQuarter(block, false)
  const groundMaterial = settleInTown(new MeshStandardMaterial(), settings, townGroundPaint)
  const ground = new Mesh(createTownGround(), groundMaterial)
  const trees = createTownTrees(settings, houses)
  const farShore = createFarShore(settings)
  const farBoats = createFarBoats(settings)
  group.add(ground, ...trees.meshes, farShore.mesh, ...farBoats.meshes)
  const culled = group.children.filter(part => part.frustumCulled)
  const setCulling = (isCulled: boolean) => culled.forEach(part => (part.frustumCulled = isCulled))
  setCulling(false)
  for (const part of group.children) part.renderOrder = DRAWN_AFTER_THE_SET
  for (const part of [ground, farShore.mesh]) part.renderOrder = DRAWN_AFTER_THE_SET + 1
  let shownFrames = 0

  return {
    group,
    farBoats,
    update() {
      townFinishes.followLamps()
      farBoats.update()
      shownFrames += 1
      if (shownFrames === FRAMES_TO_UPLOAD_EVERYTHING) setCulling(true)
    },
    dispose() {
      group.traverse(part => {
        if (part instanceof InstancedMesh) part.dispose()
        else if (part instanceof Mesh) part.geometry.dispose()
      })
      for (const part of [townFinishes, houseMaterial, groundMaterial, trees, farShore, farBoats, rooftops]) part.dispose()
    },
  }
}
