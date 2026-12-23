import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, Vector4 } from 'three'
import { ambience } from '../../../alfama-tram/ambience'
import { block, merge } from '../../../alfama-tram/geometryKit'
import { RIVER_LEVEL } from '../../../alfama-tram/terrain'
import { settleInTown } from './townMaterial'
import type { TownSettings } from './townMaterial'

interface FarBoat {
  x: number
  z: number
  speed: number
  size: number
  isShip: boolean
  hull: string
  sail: string
}

const boats: FarBoat[] = [
  { x: -96, z: 168, speed: 0.5, size: 1.15, isShip: false, hull: '#5a4634', sail: '#efe3cd' },
  { x: 58, z: 236, speed: -0.42, size: 1.25, isShip: false, hull: '#28485c', sail: '#f4ead8' },
  { x: -215, z: 330, speed: 0.55, size: 1.3, isShip: false, hull: '#e4dccb', sail: '#f2e7d2' },
  { x: 190, z: 420, speed: -0.9, size: 1.3, isShip: true, hull: '#2f4450', sail: '#ece5d6' },
  { x: 268, z: 176, speed: -0.36, size: 1.05, isShip: false, hull: '#eee7d8', sail: '#e8d2ab' },
  { x: -40, z: 520, speed: 0.4, size: 1.4, isShip: false, hull: '#d9d0bd', sail: '#f2e7d2' },
  { x: -470, z: 560, speed: 0.8, size: 1.9, isShip: true, hull: '#46525a', sail: '#dfd8ca' },
]

const SAIL = 1

const triangle = (corners: number[]) => {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
  return geometry
}

function withPart(geometry: BufferGeometry, part: number) {
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(geometry.attributes.position.count * 2).fill(part), 2))
  return geometry
}

const taperedHull = (length: number, height: number, beam: number) => {
  const hull = block(length, height, beam, 0, height / 2 - 0.25, 0)
  const { position } = hull.attributes
  for (let vertex = 0; vertex < position.count; vertex++) {
    const alongShare = position.getX(vertex) / (length / 2)
    const isLow = position.getY(vertex) < 0
    position.setX(vertex, position.getX(vertex) * (isLow ? 0.84 : 1))
    if (alongShare > 0) position.setZ(vertex, position.getZ(vertex) * 0.14)
  }
  return hull
}

const sailBoat = () =>
  merge([
    withPart(taperedHull(9, 1.5, 2.4), 0),
    withPart(block(2.6, 0.7, 1.5, -1.2, 1.5, 0), 0),
    withPart(block(0.14, 11, 0.14, 0.6, 6.2, 0), 0),
    withPart(triangle([0.4, 1.9, 0, 0.4, 11.4, 0, -4.4, 2.1, 0.9]), SAIL),
    withPart(triangle([0.9, 10.2, 0, 0.9, 1.8, 0, 4.9, 1.5, 0.5]), SAIL),
  ])

const cargoShip = () =>
  merge([
    withPart(taperedHull(46, 4.6, 7), 0),
    withPart(block(7, 6.4, 5.4, -17, 7.2, 0), SAIL),
    withPart(block(4.4, 2, 4.4, -17.4, 11.3, 0), SAIL),
    withPart(block(1.7, 3.2, 1.7, -19.6, 12.6, 0), 0),
    ...[-7, 1, 9].map((x, index) => withPart(block(6.8, 2.6, 5.4, x, 5.4 + (index % 2) * 0.5, 0), index % 2 ? 0 : SAIL)),
  ])

function floatTogether(model: BufferGeometry, crew: number[]) {
  const geometry = new InstancedBufferGeometry()
  Object.entries(model.attributes).forEach(([name, attribute]) => geometry.setAttribute(name, attribute))
  const tint = (pick: (boat: FarBoat) => string) => {
    const color = new Color()
    return new InstancedBufferAttribute(new Float32Array(crew.flatMap(index => color.set(pick(boats[index])).toArray())), 3)
  }
  const berths = new InstancedBufferAttribute(new Float32Array(crew.length * 4), 4)
  geometry.setAttribute('berth', berths)
  geometry.setAttribute('hullPaint', tint(({ hull }) => hull))
  geometry.setAttribute('sailPaint', tint(({ sail }) => sail))
  geometry.instanceCount = crew.length
  return { geometry, berths, crew }
}

const placeVertex = `
  vec3 local = transformed * berth.w;
  float heel = sin(townElapsed * 0.8 + berth.x) * 0.02;
  transformed = vec3(berth.x + (local.x + local.y * heel) * berth.z, ${RIVER_LEVEL.toFixed(2)} + local.y + sin(townElapsed * 0.9 + berth.y) * 0.06, berth.y + local.z);
  boatPart = uv.x;
  boatHull = hullPaint;
  boatSail = sailPaint;`

export const farBoatCount = boats.length

export function createFarBoats(settings: TownSettings) {
  const fleets = [
    floatTogether(sailBoat(), boats.flatMap(({ isShip }, index) => (isShip ? [] : [index]))),
    floatTogether(cargoShip(), boats.flatMap(({ isShip }, index) => (isShip ? [index] : []))),
  ]
  const material = settleInTown(new MeshStandardMaterial({ flatShading: true, side: DoubleSide }), settings, {
    vertexDeclarations: `
      uniform float townElapsed;
      attribute vec4 berth;
      attribute vec3 hullPaint;
      attribute vec3 sailPaint;
      varying float boatPart;
      varying vec3 boatHull;
      varying vec3 boatSail;`,
    placeVertex,
    fragmentDeclarations: `
      varying float boatPart;
      varying vec3 boatHull;
      varying vec3 boatSail;`,
    paintSurface: `
      vec3 paintedGlow = boatSail * smoothstep(0.5, 0.6, boatPart) * (sunColor * min(sunStrength, 4.0) * 0.05);
      float paintedRoughness = 0.85;
      diffuseColor.rgb = mix(boatHull, boatSail, smoothstep(0.4, 0.6, boatPart));`,
    uniforms: { townElapsed: ambience.elapsed },
  })
  const meshes = fleets.map(({ geometry }) => {
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    return mesh
  })
  const paint = new Color()
  const reflections = {
    places: { value: boats.map(({ x, z, size, isShip }) => new Vector4(x, z, (isShip ? 20 : 3.4) * size, (isShip ? 7 : 9) * size)) },
    paints: {
      value: boats.map(({ hull, sail, isShip }) => {
        paint.set(hull).lerp(new Color(sail), isShip ? 0.35 : 0.7)
        return new Vector4(paint.r, paint.g, paint.b, 1)
      }),
    },
  }

  return {
    meshes,
    reflections,
    update() {
      const time = ambience.elapsed.value
      boats.forEach(({ x, speed }, index) => reflections.places.value[index].setX(x + speed * time))
      for (const { berths, crew } of fleets) {
        crew.forEach((boat, slot) => {
          const { x, z, speed, size } = boats[boat]
          berths.setXYZW(slot, x + speed * time, z, Math.sign(speed), size)
        })
        berths.needsUpdate = true
      }
    },
    dispose() {
      fleets.forEach(({ geometry }) => geometry.dispose())
      material.dispose()
    },
  }
}

export type FarBoats = ReturnType<typeof createFarBoats>
