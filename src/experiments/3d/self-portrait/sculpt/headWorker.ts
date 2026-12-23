import type { SculptedHead } from '../../../../components/portrait/sculpt/figure'
import type { HairMesh } from '../../../../components/portrait/sculpt/fineHairs'
import { deliverWork } from '../../../../components/portrait/workshop/workerTask'
import { growBeardAndSides } from '../hair/stubbleGrowth'
import { earField, growBrows, growLashes, sculptHead } from './figureField'
import { beardDensity, browDensity, scalpDensity } from './hairline'
import { HEAD_MESH_ZONES } from './meshZones'

export interface SculptedMan extends SculptedHead {
  stubble: HairMesh
}

const isAboveWaist = (_side: number, y: number) => y > -4.6

const skin = sculptHead({ zones: HEAD_MESH_ZONES, isShown: isAboveWaist })
const vertexCount = skin.points.length / 3
const beard = new Float32Array(vertexCount)
const scalp = new Float32Array(vertexCount)
const growth = new Float32Array(vertexCount)
for (let vertex = 0; vertex < vertexCount; vertex++) {
  const side = Math.abs(skin.points[vertex * 3])
  const y = skin.points[vertex * 3 + 1]
  const z = skin.points[vertex * 3 + 2]
  if (y < -1.4 || earField(side, y, z) < 0.03) continue
  beard[vertex] = beardDensity(side, y, z)
  scalp[vertex] = scalpDensity(side, y, z)
  growth[vertex] = Math.max(beard[vertex], scalp[vertex], browDensity(side, y, z))
}

const man: SculptedMan = {
  skin: { ...skin, growth },
  brows: growBrows(),
  lashes: growLashes(),
  stubble: growBeardAndSides(skin, beard, scalp),
}
deliverWork(man)
