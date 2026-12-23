import { BoxGeometry, BufferAttribute, Group, Matrix4, Mesh, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { placeAt } from '../../../alfama-tram/geometryKit'
import { LINE_ENDS, LINE_Z, PIER_TOP, RAIL_Z, bowShare, linePoint } from './lineShape'
import type { LineMotion } from './lineShape'
import { createPieceTray, disposeMeshes } from './pieceTray'
import type { PieceTray } from './pieceTray'
import { cord, sheet, tinted, turned } from './shapeTools'
import { terraceFinishes } from './terraceFinishes'

const IRON = '#ffffff'
const COTTON = '#f3ecdc'
const ROPE_RADIUS = 0.0029
const ROPE_PITCH = 0.0165
const ARM_HEIGHT = PIER_TOP + 0.575
export const KNOB_HEIGHT = PIER_TOP + 0.7

function twistRope() {
  const length = LINE_ENDS.east - LINE_ENDS.west
  const steps = Math.round((length / ROPE_PITCH) * 8)
  const geometry = sheet(
    15,
    steps,
    (across, down, target) => {
      const along = down * length
      const angle = (across + along / ROPE_PITCH) * Math.PI * 2
      const strand = Math.abs(Math.cos(across * Math.PI * 3))
      const radius = ROPE_RADIUS * (0.7 + 0.32 * Math.sqrt(strand))
      linePoint(LINE_ENDS.west + along, target)
      target.y += Math.cos(angle) * radius
      target.z += Math.sin(angle) * radius
      return target
    },
    { color: COTTON, uvAcross: 0.1, uvDown: length * 6 }
  )
  const { count } = geometry.attributes.position
  const lifted = new Float32Array(count * 3)
  const swung = new Float32Array(count * 3)
  for (let vertex = 0; vertex < count; vertex++) {
    const share = bowShare(geometry.attributes.position.getX(vertex))
    lifted[vertex * 3 + 1] = share
    swung[vertex * 3 + 2] = share
  }
  geometry.morphTargetsRelative = true
  geometry.morphAttributes.position = [new BufferAttribute(lifted, 3), new BufferAttribute(swung, 3)]
  return geometry
}

function scroll(centre: Vector3, from: number, to: number, startRadius: number, endRadius: number) {
  const points: Vector3[] = []
  for (let step = 0; step <= 26; step++) {
    const share = step / 26
    const angle = from + (to - from) * share
    const radius = startRadius + (endRadius - startRadius) * share
    points.push(new Vector3(centre.x, centre.y + Math.sin(angle) * radius, centre.z + Math.cos(angle) * radius))
  }
  return cord(points, 0.0062, { sides: 8, steps: 60, color: IRON })
}

function raisePost(tray: PieceTray, x: number, side: 1 | -1) {
  const frame = placeAt(x, PIER_TOP, RAIL_Z)
  tray.add('iron', turned([[0, 0], [0.072, 0], [0.072, 0.009], [0.066, 0.013], [0.03, 0.016], [0.024, 0.03], [0.0165, 0.04], [0.0155, 0.3], [0.021, 0.306], [0.021, 0.322], [0.0145, 0.33], [0.0135, 0.6], [0.02, 0.606], [0.02, 0.62], [0.0125, 0.628], [0.0125, 0.68], [0, 0.68]], IRON, 24), frame)
  tray.add('wood', turned([[0.0125, 0.655], [0.026, 0.668], [0.034, 0.69], [0.033, 0.712], [0.022, 0.73], [0, 0.736]], '#7d5a3a', 24), frame)
  for (const [boltX, boltZ] of [[-0.048, 0], [0.048, 0], [0, -0.048], [0, 0.048]]) {
    tray.add('iron', tinted(new SphereGeometry(0.0085, 10, 6), IRON), placeAt(x + boltX, PIER_TOP + 0.011, RAIL_Z + boltZ))
  }
  const armLength = RAIL_Z - LINE_Z
  tray.add('iron', tinted(new BoxGeometry(0.013, 0.019, armLength - 0.022), IRON), placeAt(x, ARM_HEIGHT + 0.0195, LINE_Z + 0.022 + (armLength - 0.022) / 2))
  tray.add('iron', scroll(new Vector3(x, ARM_HEIGHT - 0.12, RAIL_Z - 0.145), Math.PI * 0.5, Math.PI * -0.05, 0.13, 0.13))
  tray.add('iron', scroll(new Vector3(x, ARM_HEIGHT - 0.052, RAIL_Z - 0.2), Math.PI * 0.42, Math.PI * 2.7, 0.058, 0.012))
  tray.add('iron', scroll(new Vector3(x, ARM_HEIGHT - 0.03, LINE_Z + 0.11), Math.PI * 0.5, Math.PI * -1.5, 0.041, 0.009))
  tray.add('iron', tinted(new TorusGeometry(0.0125, 0.0038, 10, 24), IRON).applyMatrix4(new Matrix4().makeRotationY(Math.PI / 2)), placeAt(x, ARM_HEIGHT, LINE_Z))
  tray.add('iron', tinted(new BoxGeometry(0.011, 0.012, 0.014), IRON), placeAt(x, ARM_HEIGHT + 0.0155, LINE_Z + 0.012))
  tieKnot(tray, x, side)
}

function tieKnot(tray: PieceTray, x: number, side: 1 | -1) {
  const wraps: Vector3[] = []
  for (let step = 0; step <= 44; step++) {
    const angle = (step / 11) * Math.PI * 2
    const along = 0.016 + (step / 44) * 0.021
    const point = linePoint(x + side * along)
    wraps.push(point.add(new Vector3(0, Math.cos(angle) * 0.0052, Math.sin(angle) * 0.0052)))
  }
  tray.add('cotton', cord(wraps, 0.0026, { sides: 8, steps: 150, color: COTTON }))
  const loop = [
    [0.02, 0.003, 0.004], [0.006, 0.008, 0.006], [-0.004, 0.0095, 0.002], [-0.0062, 0, 0], [-0.004, -0.0095, -0.003], [0.008, -0.007, -0.006], [0.02, -0.004, -0.004],
  ].map(([along, rise, aside]) => new Vector3(x + side * along, ARM_HEIGHT + rise, LINE_Z + aside))
  tray.add('cotton', cord(loop, 0.0027, { sides: 8, steps: 60, color: COTTON }))
  const tail = [[0.034, -0.004, -0.004], [0.037, -0.02, -0.007], [0.034, -0.05, -0.008], [0.036, -0.085, -0.006], [0.0345, -0.112, -0.007]].map(
    ([along, drop, aside]) => new Vector3(x + side * along, ARM_HEIGHT + drop, LINE_Z + aside)
  )
  tray.add('cotton', cord(tail, 0.0026, { sides: 8, steps: 40, color: COTTON }))
  const end = tail[tail.length - 1]
  tray.add('cotton', turned([[0, 0.006], [0.0036, 0.005], [0.0044, 0], [0.0036, -0.005], [0.0058, -0.02], [0, -0.022]], COTTON, 12), placeAt(end.x, end.y, end.z))
}

export function createClothesLine() {
  const group = new Group()
  const tray = createPieceTray()
  raisePost(tray, LINE_ENDS.west, 1)
  raisePost(tray, LINE_ENDS.east, -1)
  const posts = tray.build()
  const rope = new Mesh(twistRope(), terraceFinishes.cotton)
  rope.receiveShadow = true
  rope.frustumCulled = false
  group.add(posts, rope)

  return {
    group,
    show({ lift, swing }: LineMotion) {
      const influences = rope.morphTargetInfluences
      if (!influences) return
      influences[0] = lift
      influences[1] = swing
    },
    dispose() {
      disposeMeshes(group)
    },
  }
}
