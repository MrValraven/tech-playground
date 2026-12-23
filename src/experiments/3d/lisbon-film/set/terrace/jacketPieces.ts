import type { BufferGeometry } from 'three'
import { CatmullRomCurve3, Color, Vector3 } from 'three'
import { JACKET, backSurface, bodyHalfWidth, foldShade, frontSurface, hemLine, openingEdge, shoulderLine } from './jacketShape'
import { between, cord, mix, sheet, smooth, tinted, turned } from './shapeTools'
import type { SurfacePoint } from './shapeTools'

const NAVY = '#273656'
const DARK_NAVY = '#1e2942'
const LINING = '#8797ad'
const LABEL = '#efe7d4'
const TWILL = 7
const FULL_TURN = Math.PI * 2

const shade = new Color()
const shadeSpot = new Vector3()

const clamped = (value: number) => Math.min(1, Math.max(0, value))
const sew = (points: Vector3[], color = DARK_NAVY, radius = 0.0017) => cord(points, radius, { sides: 6, steps: points.length * 3, color })

const sampled = (count: number, pointAt: (share: number) => Vector3) => Array.from({ length: count + 1 }, (_, index) => pointAt(index / count))

const princessSeam = (side: 1 | -1) =>
  sampled(44, share => {
    const depth = mix(0.1, JACKET.hem - 0.004, share)
    const x = side * between(depth, [[0.1, 0.15], [0.16, 0.112], [0.23, 0.094], [0.37, 0.082], [0.5, 0.098], [0.66, 0.122]])
    return new Vector3(x, -depth, frontSurface(x, -depth) + 0.0004)
  })

function frontPanel(side: 1 | -1): BufferGeometry[] {
  const lift = side === 1 ? 0.013 : 0.001
  const point: SurfacePoint = (across, down, target) => {
    const guess = -down * JACKET.hem
    const edge = openingEdge(-guess)
    const x = mix(edge, bodyHalfWidth(-guess), across)
    const y = mix(shoulderLine(x), hemLine(x * side), down)
    return target.set(side * x, y, frontSurface(side * x, y) + lift * (1 - smooth(x, 0.02, 0.085)) * smooth(-y, 0.12, 0.24))
  }
  const shaded = (across: number, down: number) => {
    const { x, y } = point(across, down, shadeSpot)
    return shade.set(NAVY).multiplyScalar(foldShade(x, y))
  }
  const edge = sampled(40, share => point(0, share, new Vector3()))
  const hem = sampled(30, share => point(share, 1, new Vector3()))
  return [sheet(48, 84, point, { color: shaded, uvAcross: TWILL * 0.24, uvDown: TWILL * JACKET.hem, isFlipped: side < 0 }), sew(edge), sew(hem), sew(princessSeam(side), DARK_NAVY, 0.0015)]
}

function backPanel(): BufferGeometry[] {
  const point: SurfacePoint = (across, down, target) => {
    const guess = down * JACKET.hem
    const x = mix(-1, 1, across) * bodyHalfWidth(guess)
    const y = mix(shoulderLine(x) - (Math.abs(x) < 0.074 ? 0.012 : 0), hemLine(-x), down)
    return target.set(x, y, backSurface(x, y))
  }
  const lining: SurfacePoint = (across, down, target) => {
    const x = mix(-0.124, 0.124, across)
    const y = mix(shoulderLine(x) - 0.014, -0.36, down)
    return target.set(x, y, backSurface(x, y) + 0.004)
  }
  const label: SurfacePoint = (across, down, target) => {
    const x = mix(-0.024, 0.024, across)
    const y = mix(-0.078, -0.1, down)
    return target.set(x, y, backSurface(x, y) + 0.0062)
  }
  const loop = [[-0.02, -0.066], [-0.012, -0.076], [0.012, -0.076], [0.02, -0.066]].map(([x, y]) => new Vector3(x, y, backSurface(x, y) + 0.0085))
  return [
    sheet(48, 60, point, { color: NAVY, uvAcross: TWILL * 0.46, uvDown: TWILL * JACKET.hem, isFlipped: true }),
    sheet(24, 24, lining, { color: LINING, uvAcross: 2, uvDown: 2 }),
    sheet(6, 3, label, { color: LABEL, uvAcross: 0.4, uvDown: 0.2 }),
    sew(loop, DARK_NAVY, 0.0014),
  ]
}

const LAPEL_EDGE: [number, number, number][] = [
  [0, -JACKET.overlap, JACKET.breakDepth],
  [0.12, -0.01, 0.256],
  [0.4, 0.044, 0.186],
  [0.62, 0.083, 0.124],
  [0.74, 0.104, 0.09],
  [0.78, 0.074, 0.079],
  [1, 0.084, 0.02],
]

function lapelEdge(share: number) {
  const index = Math.max(1, LAPEL_EDGE.findIndex(([place]) => clamped(share) <= place))
  const [from, fromX, fromDepth] = LAPEL_EDGE[index - 1]
  const [to, toX, toDepth] = LAPEL_EDGE[index]
  const inside = (clamped(share) - from) / (to - from)
  return { x: mix(fromX, toX, inside), depth: mix(fromDepth, toDepth, inside) }
}

function lapel(side: 1 | -1): BufferGeometry[] {
  const lift = side === 1 ? 0.013 : 0.001
  const point: SurfacePoint = (across, down, target) => {
    const share = 1 - down
    const rollDepth = mix(JACKET.breakDepth, 0.012, clamped(share))
    const edge = lapelEdge(share)
    const x = mix(openingEdge(rollDepth) - 0.001, edge.x, across)
    const y = -mix(rollDepth, edge.depth, across)
    const roll = Math.sin(clamped(across * 1.15) * Math.PI) * 0.0075 * clamped(share * 5)
    const overlap = lift * (1 - smooth(x, 0.02, 0.085)) * smooth(-y, 0.12, 0.24)
    return target.set(side * x, y, frontSurface(side * x, y) + overlap + 0.0042 + roll)
  }
  const outer = sampled(50, share => point(1, share, new Vector3())).slice(9)
  return [sheet(12, 50, point, { color: NAVY, uvAcross: TWILL * 0.1, uvDown: TWILL * 0.24, isFlipped: side < 0 }), sew(outer, DARK_NAVY, 0.002)]
}

const COLLAR_WIDTH = 0.86
const path = (points: [number, number, number][]) => new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x * COLLAR_WIDTH, y, z)))

function collar(): BufferGeometry[] {
  const crease = path([[0, -0.018, -0.044], [0.045, -0.008, -0.038], [0.078, 0.012, -0.008], [0.069, -0.012, 0.028], [0.043, -0.075, 0.05]])
  const fall = path([[0, -0.078, -0.06], [0.07, -0.062, -0.052], [0.124, 0.007, -0.006], [0.128, -0.02, 0.034], [0.108, -0.066, 0.05]])
  const stand = path([[0, -0.052, -0.034], [0.042, -0.042, -0.03], [0.07, -0.02, -0.006], [0.063, -0.034, 0.02], [0.041, -0.079, 0.044]])
  const start = new Vector3()
  const end = new Vector3()
  const between3 = (from: CatmullRomCurve3, to: CatmullRomCurve3, bulge: number): SurfacePoint => (across, down, target) => {
    const share = clamped(Math.abs(across * 2 - 1))
    const side = across < 0.5 ? -1 : 1
    from.getPoint(share, start)
    to.getPoint(share, end)
    target.copy(start).lerp(end, down)
    target.y += Math.sin(clamped(down) * Math.PI) * bulge
    if (target.z > 0.012) target.z = Math.max(target.z, frontSurface(target.x, target.y) + 0.0085 + Math.sin(clamped(down) * Math.PI) * bulge)
    target.x *= side
    return target
  }
  const falling = between3(crease, fall, 0.006)
  const standing = between3(crease, stand, 0)
  const outer = sampled(60, share => falling(share, 1, new Vector3()))
  const ends = [0, 1].map(across => sampled(6, share => falling(across, share, new Vector3())))
  return [
    sheet(72, 10, falling, { color: NAVY, uvAcross: TWILL * 0.5, uvDown: TWILL * 0.06 }),
    sheet(72, 6, standing, { color: DARK_NAVY, uvAcross: TWILL * 0.5, uvDown: TWILL * 0.03 }),
    sew(outer, DARK_NAVY, 0.0021),
    ...ends.map(points => sew(points, DARK_NAVY, 0.0021)),
  ]
}

const SLEEVE_WIDTH: [number, number][] = [[0, 0.012], [0.05, 0.042], [0.14, 0.06], [0.3, 0.057], [0.55, 0.049], [0.8, 0.0455], [1, 0.047]]
const SLEEVE_DEPTH: [number, number][] = [[0, 0.011], [0.06, 0.025], [0.16, 0.034], [0.5, 0.029], [1, 0.025]]

function sleevePoint(side: 1 | -1, inset = 0): SurfacePoint {
  return (across, down, target) => {
    const angle = across * FULL_TURN
    const length = side === 1 ? 0.56 : 0.553
    const hang = clamped(down)
    const centre = between(hang, [[0, 0.162], [0.12, 0.184], [0.5, 0.211], [1, side === 1 ? 0.206 : 0.228]])
    const creases = Math.sin(down * 46 + Math.cos(angle) * 2.4) * 0.0032 * Math.exp(-(((down - 0.5) / 0.16) ** 2)) + Math.sin(down * 29 + angle * 2) * 0.0022 * smooth(down, 0.1, 0.4)
    const long = Math.sin(angle * 3 + down * 4) * 0.0024 * smooth(down, 0.12, 0.4)
    const width = between(hang, SLEEVE_WIDTH) + creases + long - inset
    const thickness = between(hang, SLEEVE_DEPTH) + creases + long - inset
    const slant = Math.cos(angle) * (0.03 * (1 - smooth(hang, 0, 0.3)))
    return target.set(side * (centre + Math.cos(angle) * width), -0.012 - down * length - slant, 0.012 + Math.sin(angle) * thickness + Math.sin(hang * Math.PI) * -0.008 + smooth(hang, 0.5, 1) * 0.022)
  }
}

function sleeve(side: 1 | -1): BufferGeometry[] {
  const point = sleevePoint(side)
  const inner = sleevePoint(side, 0.003)
  const ringAt = (down: number, radius: number, color = DARK_NAVY) => sew(sampled(28, share => point(share, down, new Vector3())), color, radius)
  return [
    sheet(36, 84, point, { color: (across, down) => shade.set(NAVY).multiplyScalar(0.94 + 0.17 * Math.sin(down * 46 + Math.cos(across * FULL_TURN) * 2.4) * Math.exp(-(((down - 0.5) / 0.2) ** 2)) + 0.09 * Math.sin(across * FULL_TURN * 3 + down * 4)), uvAcross: TWILL * 0.26, uvDown: TWILL * 0.6, isFlipped: side > 0 }),
    sheet(28, 8, (across, down, target) => inner(across, 1 - down * 0.14, target), { color: LINING, isFlipped: side > 0 }),
    ringAt(1, 0.0022),
    ringAt(0.868, 0.0024, '#141c31'),
    ringAt(0.852, 0.0024, '#141c31'),
  ]
}

function pocketFlap(x: number, depth: number, width: number, height: number): BufferGeometry[] {
  const point: SurfacePoint = (across, down, target) => {
    const spread = clamped(across * 1.12 - 0.06)
    const fall = clamped(down * 1.12 - 0.06)
    const placeX = x + (spread - 0.5) * width
    const placeY = -depth - fall * height * (1 + 0.16 * Math.sin(spread * Math.PI))
    const isTucked = across < 0.03 || across > 0.97 || down < 0.03 || down > 0.97
    return target.set(placeX, placeY, frontSurface(placeX, placeY) + (isTucked ? -0.002 : 0.0045 + Math.sin(fall * Math.PI) * 0.002))
  }
  const seam = sampled(16, share => point(0.06 + share * 0.88, 0.94, new Vector3()))
  return [sheet(18, 18, point, { color: NAVY, uvAcross: TWILL * width, uvDown: TWILL * height }), sew(seam, DARK_NAVY, 0.0016)]
}

const LAPEL_BADGE = { x: 0.068, y: -0.122 }
const FRONT_BUTTONS = [0.305, 0.383, 0.46, 0.537]

function button(x: number, y: number, z: number, radius: number) {
  const dome = turned([[radius, -0.002], [radius, 0.0012], [radius * 0.93, 0.0024], [radius * 0.84, 0.0018], [radius * 0.8, 0.0024], [radius * 0.5, 0.0042], [0, 0.005]], '#ffffff', 24)
  return dome.rotateX(Math.PI / 2).translate(x, y, z)
}

export function cutJacket() {
  return [
    ...backPanel(),
    ...frontPanel(-1),
    ...frontPanel(1),
    ...lapel(-1),
    ...lapel(1),
    ...collar(),
    ...sleeve(-1),
    ...sleeve(1),
    ...pocketFlap(-0.126, 0.478, 0.104, 0.034),
    ...pocketFlap(0.126, 0.478, 0.104, 0.034),
  ].map(geometry => (geometry.attributes.color ? geometry : tinted(geometry, NAVY)))
}

export function castButtons() {
  const buttons = FRONT_BUTTONS.map(depth => button(-0.006, -depth, frontSurface(-0.006, -depth) + 0.0155, 0.0105))
  buttons.push(button(LAPEL_BADGE.x, LAPEL_BADGE.y, frontSurface(LAPEL_BADGE.x, LAPEL_BADGE.y) + 0.0125, 0.0085))
  for (const side of [-1, 1] as const) {
    for (const down of [0.9, 0.95]) {
      const spot = sleevePoint(side)(0.33, down, new Vector3())
      buttons.push(button(spot.x, spot.y, spot.z + 0.001, 0.0068))
    }
  }
  return buttons
}
