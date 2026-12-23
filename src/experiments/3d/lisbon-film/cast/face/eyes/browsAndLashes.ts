import { Color, MeshStandardMaterial, Vector3 } from 'three'
import { createRandom, randomBetween } from '../../../../alfama-tram/random'
import { catchLanternLight } from '../../../../alfama-tram/lanternLight'
import type { FacePlan } from '../plans/facePlan'
import { EXPRESSION_ORDER } from '../sculpt/expressions'
import type { SkinSpot } from '../sculpt/expressions'
import { createCurve, mix, smooth } from '../sculpt/forms'
import type { Point } from '../sculpt/forms'
import type { Skin } from '../sculpt/skinSurface'
import { LOWER_LID, SurfaceCanvas, UPPER_LID } from '../sculpt/surfaceCanvas'

const SIDES = 3

type HairPath = (step: number) => Vector3

export function createSkinReader({ geometry, shape }: Skin) {
  const points = geometry.getAttribute('position').array
  const normals = geometry.getAttribute('normal').array
  const { grid } = shape
  const middle = (grid.width - 1) / 2
  const firstRow = grid.levels.findIndex(level => level < 0.74)
  return (side: number, y: number, lift: number, target: Vector3) => {
    let nearest = 0
    let gap = Infinity
    for (let row = firstRow; row < grid.eyeRow; row++) {
      for (let column = middle; column < middle + 44; column++) {
        const vertex = (row * grid.width + column) * 3
        const distance = (points[vertex] - side) ** 2 + (points[vertex + 1] - y) ** 2
        if (distance < gap) {
          gap = distance
          nearest = vertex
        }
      }
    }
    const [x, height, depth] = [points[nearest], points[nearest + 1], points[nearest + 2]]
    const [normalX, normalY, normalZ] = [normals[nearest], normals[nearest + 1], Math.max(0.35, normals[nearest + 2])]
    target.set(side, y, depth - (normalX * (side - x) + normalY * (y - height)) / normalZ)
    target.x += normalX * lift
    target.y += normalY * lift
    target.z += normalZ * lift
    return target
  }
}

export function growBrowsAndLashes(plan: FacePlan, skin: Skin) {
  const { brow, eye, tones } = plan
  const canvas = new SurfaceCanvas(9000)
  const random = createRandom(plan.seed + 3)
  const readSkin = createSkinReader(skin)
  const { lids } = skin.shape
  const move: Point = [0, 0, 0]
  const spot: SkinSpot = { side: 0, y: 0, z: 0, lipStep: 1, lipAcross: 2, isLowerLip: false }
  const place = new Vector3()

  function addHair(sign: number, steps: number, girth: (along: number) => number, color: Color, tip: Color, open: HairPath, lid?: { blend: number; shut: HairPath }) {
    const start = canvas.count
    for (let step = 0; step <= steps; step++) {
      const along = step / steps
      const centre = open(along)
      const shut = lid?.shut(along)
      const radius = girth(along)
      for (let side = 0; side < SIDES; side++) {
        const turn = (side / SIDES) * Math.PI * 2 + 0.5
        const vertex = canvas.addPoint(sign * (centre.x + Math.cos(turn) * radius * 0.7), centre.y + Math.sin(turn) * radius, centre.z + Math.cos(turn) * radius * 0.7)
        canvas.setColor(vertex, mix(color.r, tip.r, along), mix(color.g, tip.g, along), mix(color.b, tip.b, along))
        if (lid && shut) canvas.setMove(lid.blend, vertex, sign * (shut.x - centre.x), shut.y - centre.y, shut.z - centre.z)
        else {
          Object.assign(spot, { side: centre.x, y: centre.y, z: centre.z })
          EXPRESSION_ORDER.forEach((name, blend) => {
            skin.moveFor(name, spot, move)
            canvas.setMove(blend, vertex, sign * move[0], move[1], move[2])
          })
        }
      }
    }
    for (let step = 0; step < steps; step++) {
      for (let side = 0; side < SIDES; side++) {
        const next = (side + 1) % SIDES
        const corners = [start + step * SIDES + side, start + step * SIDES + next, start + (step + 1) * SIDES + next, start + (step + 1) * SIDES + side]
        if (sign > 0) canvas.faces.push(corners[0], corners[1], corners[2], corners[0], corners[2], corners[3])
        else canvas.faces.push(corners[0], corners[2], corners[1], corners[0], corners[3], corners[2])
      }
    }
  }

  const browHeight = createCurve(brow.height)
  const browThickness = createCurve(brow.thickness)
  const browColor = new Color(brow.color)
  const browTip = new Color(brow.tip)
  for (let index = 0; index < brow.count; index++) {
    const share = Math.pow((index + random()) / brow.count, 0.9)
    const side = mix(brow.from, brow.to, share)
    const spread = random() + random() - 1
    const y = browHeight(side) + spread * browThickness(side)
    const slope = (browHeight(side + 0.02) - browHeight(side - 0.02)) / 0.04
    const angle = Math.atan(slope) + mix(0.95, 0.02, smooth(0, 0.35, share)) - spread * 0.35 + randomBetween(random, -0.14, 0.14)
    const length = brow.hairLength * randomBetween(random, 0.75, 1.2) * mix(1, 0.75, smooth(0.6, 1, share))
    const tone = browColor.clone().lerp(browTip, Math.pow(random(), 1.4))
    const path: Vector3[] = Array.from({ length: 4 }, (_, step) => {
      const along = step / 3
      return readSkin(side + Math.cos(angle) * length * along, y + Math.sin(angle) * length * along - along * along * length * 0.12, 0.002 + 0.006 * Math.sin(along * 2.6), new Vector3())
    })
    for (const sign of [1, -1]) addHair(sign, 3, along => brow.hairGirth * (1 - 0.75 * along * along), tone, browTip, along => path[Math.round(along * 3)])
  }

  const browNormals = new Float32Array(canvas.count * 3)
  for (let vertex = 0; vertex < canvas.count; vertex++) {
    const side = canvas.points[vertex * 3]
    place.set(side * 1.6 + 0.25 * Math.sin(vertex * 1.7), 0.35 + 0.2 * Math.sin(vertex * 2.9), 0.8).normalize().toArray(browNormals, vertex * 3)
  }

  const lash = new Color(tones.lash)
  const onLid = (across: number, isUpper: boolean, closed: number, reach: number, target: Vector3) => {
    const side = eye.x + eye.halfWidth * across
    const y = lids.edgeAt(across, isUpper, closed)
    return target.set(side, y, lids.shellDepth(side, y, eye.radius + reach))
  }
  const lidPath = (across: number, isUpper: boolean, closed: number, length: number, fan: number): HairPath => along => {
    const root = onLid(across, isUpper, closed, 0.0085, new Vector3())
    place.set(root.x - eye.x, root.y - eye.y, root.z - eye.z).normalize()
    const curl = isUpper ? 0.15 + along * 0.75 : -0.5 - along * 0.2
    return root.add(new Vector3(place.x * 0.6 + fan, place.y * 0.7 + curl, place.z * 0.75).multiplyScalar(length * along))
  }
  for (const sign of [1, -1]) {
    for (const isUpper of [true, false]) {
      const blend = isUpper ? UPPER_LID : LOWER_LID
      const line = (closed: number): HairPath => along => onLid(mix(-0.93, 1.03, along), isUpper, closed, isUpper ? mix(0.0085, 0.0185, closed) : 0.0075, new Vector3())
      const lineColor = isUpper ? lash : new Color(tones.lidShade).lerp(lash, 0.3)
      addHair(sign, 26, along => (isUpper ? 0.0048 : 0.0013) * Math.pow(Math.sin(Math.PI * mix(0.12, 0.93, along)), 0.6), lineColor, lineColor, line(0), { blend, shut: line(1) })
      const count = isUpper ? 20 : 10
      for (let index = 0; index < count; index++) {
        const across = isUpper ? mix(-0.7, 1.0, (index + random() * 0.7) / count) : mix(-0.3, 0.95, (index + random()) / count)
        const outer = smooth(-0.8, 0.8, across)
        const length = (isUpper ? mix(0.006, 0.0165, outer) : mix(0.004, 0.0075, outer)) * randomBetween(random, 0.62, 1.2) * eye.lash
        const fan = across * 0.5 + 0.12 + randomBetween(random, -0.16, 0.16)
        addHair(sign, 4, along => (isUpper ? 0.0018 : 0.0008) * (1 - along * 0.85), lash, lash, lidPath(across, isUpper, 0, length, fan), { blend, shut: lidPath(across, isUpper, 1, length, fan) })
      }
    }
  }
  const normals = canvas.normalsWith(null)
  normals.set(browNormals)
  const geometry = canvas.build(normals, false)
  geometry.deleteAttribute('skinTraits')
  return geometry
}

export function createFringeMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.4 })
  catchLanternLight(material)
  return material
}

