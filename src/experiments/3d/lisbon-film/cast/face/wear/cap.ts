import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, TorusGeometry, SphereGeometry, CylinderGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { catchLanternLight } from '../../../../alfama-tram/lanternLight'
import { bell, mix, smooth } from '../sculpt/forms'

const SEGMENTS = 72
const CAP_FIT = { scale: 0.95, lean: 0.17, rise: 0.065, setBack: 0.075 }

export const capEdgeAt = (z: number) => 0.745 + CAP_FIT.lean * z

interface CapRing {
  y: number
  side: number
  front: number
  back: number
  rise?: number
}

const CROWN: readonly CapRing[] = [
  { y: 0.7, side: 0.35, front: 0.388, back: 0.446 },
  { y: 0.698, side: 0.36, front: 0.398, back: 0.456 },
  { y: 0.79, side: 0.363, front: 0.402, back: 0.46 },
  { y: 0.796, side: 0.369, front: 0.408, back: 0.466 },
  { y: 0.85, side: 0.396, front: 0.432, back: 0.486, rise: 0.02 },
  { y: 0.905, side: 0.412, front: 0.445, back: 0.495, rise: 0.045 },
  { y: 0.94, side: 0.416, front: 0.446, back: 0.494, rise: 0.058 },
  { y: 0.973, side: 0.4, front: 0.426, back: 0.47, rise: 0.064 },
  { y: 1.0, side: 0.35, front: 0.372, back: 0.41, rise: 0.062 },
  { y: 1.03, side: 0.26, front: 0.28, back: 0.31, rise: 0.05 },
  { y: 1.04, side: 0.13, front: 0.14, back: 0.15, rise: 0.02 },
  { y: 1.043, side: 0.001, front: 0.001, back: 0.001, rise: 0 },
]
const BAND_RINGS = 3
const SQUARENESS = 2.35

const squareReach = (angle: number) => Math.pow(Math.pow(Math.abs(Math.sin(angle)), SQUARENESS) + Math.pow(Math.abs(Math.cos(angle)), SQUARENESS), -1 / SQUARENESS)

function loftCap() {
  const points: number[] = []
  const colors: number[] = []
  const faces: number[] = []
  const cloth = new Color('#22314f')
  const band = new Color('#182338')
  const width = SEGMENTS + 1
  const profile: CapRing[] = CROWN.flatMap((ring, index) => (index > 0 && index <= BAND_RINGS ? [ring, ring] : [ring]))
  profile.forEach((ring, row) => {
    for (let step = 0; step <= SEGMENTS; step++) {
      const angle = (step / SEGMENTS) * Math.PI * 2 - Math.PI
      const reach = squareReach(angle)
      const forward = Math.cos(angle) * reach
      const slouch = 1 + 0.008 * Math.sin(angle * 5 + ring.y * 20) * smooth(0.8, 0.9, ring.y) * smooth(1.04, 1, ring.y)
      points.push(Math.sin(angle) * reach * ring.side * slouch, ring.y + (ring.rise ?? 0) * Math.max(0, forward) ** 2 - 0.012 * (1 - Math.max(0, forward)), forward * (forward > 0 ? ring.front : ring.back) * slouch - 0.012)
      const tone = row < BAND_RINGS * 2 ? band : cloth
      colors.push(tone.r, tone.g, tone.b)
    }
  })
  for (let row = 0; row < profile.length - 1; row++) {
    for (let step = 0; step < SEGMENTS; step++) {
      const corner = row * width + step
      faces.push(corner, corner + 1, corner + width + 1, corner, corner + width + 1, corner + width)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

function curvePeak() {
  const columns = 34
  const rows = 9
  const points: number[] = []
  const faces: number[] = []
  const layers = [0, 0.012]
  for (const layer of layers) {
    for (let row = 0; row <= rows; row++) {
      const share = row / rows
      for (let column = 0; column <= columns; column++) {
        const across = (column / columns) * 2 - 1
        const angle = across * 1.12
        const reach = 0.152 * Math.pow(Math.cos(across * Math.PI * 0.5), 0.62) * share
        const x = Math.sin(angle) * (0.365 + reach * 0.42)
        const z = Math.cos(angle) * 0.392 + reach * 0.93 - 0.012
        const droop = 0.62 * reach + 0.5 * reach * reach + 0.09 * across * across * share
        const edge = layer === 0 ? 0 : 0.012 * (1 - bell(share, 1, 0.06))
        points.push(x, 0.728 - droop - edge, z)
      }
    }
  }
  const width = columns + 1
  const size = (rows + 1) * width
  layers.forEach((_, layer) => {
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const corner = layer * size + row * width + column
        const quad = [corner, corner + width, corner + width + 1, corner, corner + width + 1, corner + 1]
        faces.push(...(layer === 0 ? quad : quad.toReversed()))
      }
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

function buildBrass() {
  const front = new Vector3(0, 0.872, 0.433)
  const disc = new CylinderGeometry(0.046, 0.05, 0.012, 28).rotateX(Math.PI / 2 - 0.2).translate(front.x, front.y, front.z)
  const rim = new TorusGeometry(0.047, 0.006, 8, 30).rotateX(-0.2).translate(front.x, front.y + 0.001, front.z + 0.006)
  const window = [-0.017, 0, 0.017].map(x => new CylinderGeometry(0.0062, 0.0062, 0.01, 10).rotateX(Math.PI / 2 - 0.2).translate(x, front.y + 0.009, front.z + 0.009))
  const sill = new CylinderGeometry(0.0045, 0.0045, 0.058, 8).rotateZ(Math.PI / 2).translate(0, front.y - 0.011, front.z + 0.009)
  const buttons = [1, -1].map(sign => new SphereGeometry(0.017, 12, 8).scale(1, 1, 0.6).rotateY(sign * 1.14).translate(sign * 0.354, 0.739, 0.168))
  const cordPoints = (turn: number) => {
    const angle = mix(-1.12, 1.12, turn)
    const reach = squareReach(angle)
    return new Vector3(Math.sin(angle) * reach * 0.37, 0.742 - 0.006 * Math.cos(angle), Math.cos(angle) * reach * 0.41 - 0.012)
  }
  const cords = [0, 1].map(strand => {
    const points: number[] = []
    const faces: number[] = []
    const steps = 116
    const sides = 5
    for (let step = 0; step <= steps; step++) {
      const centre = cordPoints(step / steps)
      const outward = new Vector3(centre.x, 0, centre.z).normalize()
      const twist = (step / steps) * 95 + strand * Math.PI
      centre.addScaledVector(outward, Math.cos(twist) * 0.0052).setY(centre.y + Math.sin(twist) * 0.0052)
      for (let side = 0; side < sides; side++) {
        const turn = (side / sides) * Math.PI * 2
        points.push(centre.x + outward.x * Math.cos(turn) * 0.0062, centre.y + Math.sin(turn) * 0.0062, centre.z + outward.z * Math.cos(turn) * 0.0062)
        if (step === steps) continue
        const next = (side + 1) % sides
        const corner = step * sides
        faces.push(corner + side, corner + sides + side, corner + sides + next, corner + side, corner + sides + next, corner + next)
      }
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
    geometry.setIndex(faces)
    geometry.computeVertexNormals()
    return geometry
  })
  const pieces = [disc, rim, ...window, sill, ...buttons, ...cords].map(piece => {
    piece.deleteAttribute('uv')
    return piece
  })
  const brass = mergeGeometries(pieces)
  pieces.forEach(piece => piece.dispose())
  return brass
}

export function createCap(brass: MeshStandardMaterial) {
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.7 })
  const lacquer = new MeshStandardMaterial({ color: '#0c0f16', roughness: 0.22, envMapIntensity: 1 })
  catchLanternLight(cloth)
  catchLanternLight(lacquer)
  const group = new Group()
  const crown = new Mesh(loftCap(), cloth)
  const peak = new Mesh(curvePeak(), lacquer)
  group.add(crown, peak, new Mesh(buildBrass(), brass))
  group.scale.setScalar(CAP_FIT.scale)
  group.rotation.x = -CAP_FIT.lean
  group.position.set(0, CAP_FIT.rise, CAP_FIT.setBack)
  return {
    group,
    crown,
    peak,
    dispose() {
      group.children.forEach(child => (child as Mesh).geometry.dispose())
      cloth.dispose()
      lacquer.dispose()
    },
  }
}
