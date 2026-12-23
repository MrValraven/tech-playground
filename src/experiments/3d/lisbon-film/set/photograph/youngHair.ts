import { Color, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { growCurls } from '../../cast/face/hair/curls'
import { growGatheredHair } from '../../cast/face/hair/gatheredHair'
import type { HairCanvas } from '../../cast/face/hair/hairCanvas'
import type { Scalp } from '../../cast/face/hair/scalp'
import type { FacePlan } from '../../cast/face/plans/facePlan'
import type { Point } from '../../cast/face/sculpt/forms'
import { joined, tinted } from '../terrace/shapeTools'

type GrownHair = ReturnType<HairCanvas['build']>

const CLOUD_CENTRE = new Vector3(0, 0.62, -0.1)
const CLOUD_LAYERS: { size: [number, number, number]; seed: number }[] = [
  { size: [1.04, 1.02, 1.03], seed: 21 },
  { size: [1.2, 1.12, 1.16], seed: 47 },
]
const HOOP = { radius: 0.082, girth: 0.0065 }

export function growCloudOfCurls(plan: FacePlan): GrownHair[] {
  return CLOUD_LAYERS.flatMap(({ size, seed }) => {
    const { always, bareheaded } = growCurls({ ...plan, seed })
    for (const { geometry } of [always, bareheaded]) {
      geometry.translate(-CLOUD_CENTRE.x, -CLOUD_CENTRE.y, -CLOUD_CENTRE.z)
      geometry.scale(...size)
      geometry.translate(CLOUD_CENTRE.x, CLOUD_CENTRE.y, CLOUD_CENTRE.z)
    }
    return [always, bareheaded]
  })
}

export const growBun = (plan: FacePlan, scalp: Scalp): GrownHair[] => [growGatheredHair(plan, scalp).always]

function bloom(size: number, petals: number) {
  const pieces: BufferGeometry[] = []
  for (const [ring, reach, tilt] of [[0, 0.62, 0.35], [1, 0.36, 0.8]] as const) {
    for (let petal = 0; petal < petals - ring; petal++) {
      const turn = ((petal + ring * 0.5) / (petals - ring)) * Math.PI * 2
      const leaf = new SphereGeometry(size * 0.5, 14, 10).scale(0.72, 1, 0.16).rotateX(tilt).translate(0, size * reach, size * 0.2 * ring).rotateZ(turn)
      pieces.push(tinted(leaf, ring === 0 ? '#f7f0e2' : '#fffaf0'))
    }
  }
  pieces.push(tinted(new SphereGeometry(size * 0.2, 12, 8).translate(0, 0, size * 0.24), '#a98b52'))
  return pieces
}

export function tuckFlowers(scalp: Scalp) {
  const place = new Vector3()
  const outward = new Vector3()
  const flowers = [
    { angle: 1.62, rise: 0.2, size: 0.085, petals: 6 },
    { angle: 1.98, rise: 0.27, size: 0.066, petals: 6 },
    { angle: 1.72, rise: 0.36, size: 0.054, petals: 5 },
  ].flatMap(({ angle, rise, size, petals }) => {
    const level = scalp.rootAt(angle) + rise
    scalp.pointAt(angle, level, place)
    scalp.normalAt(angle, level, outward)
    place.addScaledVector(outward, 0.052)
    const yaw = Math.atan2(outward.x, outward.z)
    const pitch = -Math.asin(outward.y)
    return bloom(size, petals).map(piece => piece.rotateX(pitch).rotateY(yaw).translate(place.x, place.y, place.z))
  })
  return joined(flowers)
}

export function hangHoops(lobes: readonly Point[]) {
  return joined(lobes.map(([x, y, z]) => tinted(new TorusGeometry(HOOP.radius, HOOP.girth, 10, 48).rotateY(0.62 * Math.sign(x)).translate(x + 0.016 * Math.sign(x), y - HOOP.radius * 0.9, z), '#fff2cf')))
}

export const createJewelMaterial = (roughness: number) => new MeshStandardMaterial({ color: new Color('#ffffff'), vertexColors: true, roughness, metalness: 0 })
