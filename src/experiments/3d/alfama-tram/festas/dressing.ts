import { BufferAttribute, Color, PlaneGeometry, Vector3 } from 'three'
import type { BufferGeometry, ColorRepresentation, Matrix4 } from 'three'
import { createPieceCollector } from '../geometryKit'
import { createRandom } from '../random'
import { bakeLamplight } from './lamplight'
import type { Lamp } from './lamplight'
import { createPaperCollector } from './paper'
import type { Swing } from './paper'
import type { PropName } from './props'
import { signRegion } from './signAtlas'
import type { SignName } from './signAtlas'
import { fuse, shape } from './workshop'
import type { SurfaceName, VertexPainter } from './workshop'

export interface GlowPoint {
  center: Vector3
  size: number
  color: Color
  swing: Swing
  reach: number
  isEmber: boolean
}

export interface LightPool {
  center: Vector3
  radius: number
}

interface GlowOptions {
  color?: ColorRepresentation
  swing?: Swing
  reach?: number
  isEmber?: boolean
}

const CALM: Swing = { direction: new Vector3(0, 0, 1), phase: 0 }
export const LAMP_COLOR = '#ffb055'

export function createDressing(seed: number) {
  const sturdy: BufferGeometry[] = []
  const fine: BufferGeometry[] = []
  const signs: BufferGeometry[] = []
  const props = createPieceCollector<PropName>()
  const paper = createPaperCollector()
  const lightStrings = createPaperCollector()
  const glows: GlowPoint[] = []
  const pools: LightPool[] = []
  const smokes: Vector3[] = []
  const lamps: Lamp[] = []

  const addTo =
    (bucket: BufferGeometry[]) =>
    (
      frame: Matrix4,
      surface: SurfaceName,
      color: ColorRepresentation,
      geometry: BufferGeometry | BufferGeometry[],
      paint?: VertexPainter
    ) => {
      bucket.push(shape(surface, color, geometry, paint).applyMatrix4(frame))
    }

  return {
    random: createRandom(seed),
    paper,
    lightStrings,
    glows,
    pools,
    smokes,
    addSturdy: addTo(sturdy),
    addFine: addTo(fine),
    place: props.place,
    addSign(name: SignName, width: number, height: number, frame: Matrix4) {
      const { left, right, top, bottom } = signRegion(name)
      const plane = new PlaneGeometry(width, height)
      plane.setAttribute('uv', new BufferAttribute(new Float32Array([left, top, right, top, left, bottom, right, bottom]), 2))
      signs.push(plane.applyMatrix4(frame))
    },
    addGlow(center: Vector3, size: number, { color = LAMP_COLOR, swing = CALM, reach = 0, isEmber = false }: GlowOptions = {}) {
      glows.push({ center, size, color: new Color(color), swing, reach, isEmber })
    },
    addLamp(center: Vector3, strength: number, reach: number) {
      lamps.push({ center, strength, reach })
    },
    addPool(center: Vector3, radius: number) {
      pools.push({ center, radius })
    },
    build() {
      return {
        sturdy: bakeLamplight(fuse(sturdy), lamps),
        fine: bakeLamplight(fuse(fine), lamps),
        signs: fuse(signs),
        paper: bakeLamplight(paper.build(), lamps),
        lightStrings: bakeLamplight(lightStrings.build(), lamps),
        props: props.build(),
        glows,
        pools,
        smokes,
        lamps,
      }
    },
  }
}

export type Dressing = ReturnType<typeof createDressing>
