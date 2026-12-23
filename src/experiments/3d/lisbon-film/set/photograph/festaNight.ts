import { BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { createRandom, pickFrom, randomBetween } from '../../../alfama-tram/random'
import { finishes } from '../../../alfama-tram/finishes'
import { between, joined, sheet, tinted } from '../terrace/shapeTools'

const PAPERS = ['#fff0c8', '#ffe2a6', '#fff6e2', '#f6d79c', '#ffeccf']
const FULL_TURN = Math.PI * 2

function paperLantern(radius: number, isRound: boolean, color: string) {
  const paper = new Color(color)
  const body = sheet(
    40,
    56,
    (across, down, target) => {
      const angle = across * FULL_TURN
      const bulge = isRound ? Math.sqrt(Math.max(0.05, 1 - (down * 1.8 - 0.9) ** 2)) : between(down, [[0, 0.62], [0.08, 0.72], [0.5, 0.78], [0.92, 0.72], [1, 0.62]])
      const reach = radius * bulge * (1 + 0.035 * Math.abs(Math.sin(down * Math.PI * 11)))
      return target.set(Math.cos(angle) * reach, (0.5 - down) * radius * (isRound ? 1.8 : 2.5), Math.sin(angle) * reach)
    },
    { color: (_, down) => paper.clone().multiplyScalar((0.55 + 0.45 * Math.sin(down * Math.PI)) * (0.72 + 0.28 * Math.abs(Math.sin(down * Math.PI * 11)))) }
  )
  const half = radius * (isRound ? 0.92 : 1.26)
  const rims = [half, -half].map(height => tinted(new CylinderGeometry(radius * 0.42, radius * 0.42, radius * 0.09, 20).translate(0, height, 0), '#1c1512'))
  return [body, ...rims]
}

interface Swag {
  from: Vector3
  to: Vector3
  sag: number
  count: number
  size: number
}

function hangSwag(glowing: BufferGeometry[], dark: BufferGeometry[], { from, to, sag, count, size }: Swag, seed: number) {
  const random = createRandom(seed)
  const pointAt = (share: number) => from.clone().lerp(to, share).add(new Vector3(0, -4 * sag * share * (1 - share), 0))
  dark.push(tinted(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 24 }, (_, step) => pointAt(step / 23))), 60, 0.007, 5), '#17130f'))
  for (let lantern = 0; lantern < count; lantern++) {
    const share = (lantern + 0.5) / count
    const point = pointAt(share)
    const radius = size * randomBetween(random, 0.82, 1.2)
    const isRound = lantern % 3 !== 1
    const [body, ...rims] = paperLantern(radius, isRound, pickFrom(random, PAPERS))
    const drop = radius * (isRound ? 0.96 : 1.3) + 0.03
    glowing.push(body.translate(point.x, point.y - drop, point.z))
    rims.forEach(rim => dark.push(rim.translate(point.x, point.y - drop, point.z)))
  }
}

function raiseHouses(dark: BufferGeometry[], glowing: BufferGeometry[]) {
  const random = createRandom(12)
  for (let house = 0; house < 7; house++) {
    const across = -9 + house * 3.1
    const height = randomBetween(random, 5.2, 7.5)
    dark.push(tinted(new BoxGeometry(3.05, height, 1).translate(across, height / 2, -7.6), pickFrom(random, ['#8f8778', '#a39a88', '#776f66', '#b1a894'])))
    dark.push(tinted(new BoxGeometry(0.95, 2.1, 0.06).translate(across - 0.75, 1.05, -7.08), '#2f2b28'))
    for (const [windowX, windowY] of [[0.7, 1.55], [-0.72, 3.9], [0.72, 3.9]]) {
      const isLit = random() > 0.4
      dark.push(tinted(new BoxGeometry(1.02, 1.42, 0.05).translate(across + windowX, windowY, -7.09), '#d8d0bf'))
      const pane = tinted(new BoxGeometry(0.8, 1.2, 0.06).translate(across + windowX, windowY, -7.06), isLit ? '#9c7a45' : '#28241f')
      if (isLit) glowing.push(pane)
      else dark.push(pane)
    }
  }
}

function stringBulbs(glowing: BufferGeometry[]) {
  for (const [height, depth, shift] of [[2.75, -5.6, 0], [2.45, -6.6, 0.3]]) {
    for (let bulb = 0; bulb < 34; bulb++) {
      const across = -9.5 + bulb * 0.56 + shift
      const sag = Math.abs(Math.sin((across + 1) * 0.52)) * 0.55
      glowing.push(tinted(new SphereGeometry(0.045, 8, 6).translate(across, height + sag, depth), '#ffffff'))
    }
  }
}

function scaledPlane(width: number, depth: number) {
  const plane = new PlaneGeometry(width, depth).rotateX(-Math.PI / 2)
  const { uv } = plane.attributes
  for (let vertex = 0; vertex < uv.count; vertex++) uv.setXY(vertex, uv.getX(vertex) * width * 1.7, uv.getY(vertex) * depth * 1.7)
  return plane
}

export function dressFestaNight() {
  const glowing: BufferGeometry[] = []
  const dark: BufferGeometry[] = []
  const nearGlowing: BufferGeometry[] = []
  const nearDark: BufferGeometry[] = []
  raiseHouses(dark, glowing)
  stringBulbs(glowing)
  hangSwag(glowing, dark, { from: new Vector3(-6, 3.35, -3.4), to: new Vector3(5.6, 3.3, -4.4), sag: 0.62, count: 13, size: 0.15 }, 4)
  hangSwag(glowing, dark, { from: new Vector3(-7, 3.6, -5.4), to: new Vector3(7, 3.5, -5.6), sag: 0.6, count: 17, size: 0.15 }, 9)
  hangSwag(nearGlowing, nearDark, { from: new Vector3(-2.2, 2.24, -0.9), to: new Vector3(2.3, 2.34, -1.2), sag: 0.2, count: 14, size: 0.082 }, 15)
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })
  const glow = new MeshStandardMaterial({ vertexColors: true, color: '#000000', roughness: 1, emissive: '#ffffff', emissiveIntensity: 1 })
  glow.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * 1.9;')
  }
  const far = new Group()
  const near = new Group()
  far.add(new Mesh(joined(dark), cloth), new Mesh(joined(glowing), glow))
  near.add(new Mesh(joined(nearDark), cloth), new Mesh(joined(nearGlowing), glow))
  const ground = new Mesh(scaledPlane(40, 30), new MeshStandardMaterial({ map: finishes.waves.map, color: '#8f897f', roughness: 0.9 }))
  ground.receiveShadow = true
  far.add(ground)

  return {
    far,
    near,
    dispose() {
      for (const group of [far, near]) group.children.forEach(child => (child as Mesh).geometry.dispose())
      cloth.dispose()
      glow.dispose()
      ground.material.dispose()
    },
  }
}
