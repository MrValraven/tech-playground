import { BufferAttribute, BufferGeometry, Color, Group, MathUtils, Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from 'three'
import { ambience } from '../ambience'
import { DISTRICT_BOUNDS, QUAY, RIVER, RIVERSIDE_ROAD, SQUARE } from '../neighbourhood'
import { lampGlow } from './paintKit'
import { createCutFragmentShader, createSurfaceFragmentShader, cutVertexShader, surfaceVertexShader } from './riverShaders'

const COLUMN_WIDTH = 0.44
const ROW_DEPTH = 0.4

const columns = Math.round((DISTRICT_BOUNDS.right - DISTRICT_BOUNDS.left) / COLUMN_WIDTH)
const rows = Math.round((RIVER.to - RIVER.from) / ROW_DEPTH)

export interface FloatingShape {
  x: number
  z: number
  turn: number
  halfLength: number
  halfWidth: number
  height: number
  wake: number
}

export interface BoatPaint {
  hull: string
  upper: string
}

function createSurfaceGeometry() {
  const width = DISTRICT_BOUNDS.right - DISTRICT_BOUNDS.left
  const depth = RIVER.to - RIVER.from
  return new PlaneGeometry(width, depth, columns, rows)
    .rotateX(-Math.PI / 2)
    .translate((DISTRICT_BOUNDS.left + DISTRICT_BOUNDS.right) / 2, RIVER.level, (RIVER.from + RIVER.to) / 2)
}

function createCutGeometry() {
  const { left, right } = DISTRICT_BOUNDS
  const { from, to } = RIVER
  const faces = [
    { start: new Vector3(left, 0, from), end: new Vector3(left, 0, to), steps: rows, normal: new Vector3(-1, 0, 0) },
    { start: new Vector3(left, 0, to), end: new Vector3(right, 0, to), steps: columns, normal: new Vector3(0, 0, 1) },
    { start: new Vector3(right, 0, to), end: new Vector3(right, 0, from), steps: rows, normal: new Vector3(1, 0, 0) },
  ]
  const positions: number[] = []
  const normals: number[] = []
  const rises: number[] = []
  const alongs: number[] = []
  const index: number[] = []
  let travelled = 0
  const spot = new Vector3()
  for (const { start, end, steps, normal } of faces) {
    const length = start.distanceTo(end)
    const firstVertex = rises.length
    for (let step = 0; step <= steps; step++) {
      spot.lerpVectors(start, end, step / steps)
      for (const rise of [0, 1]) {
        positions.push(spot.x, rise ? RIVER.level : RIVER.bed, spot.z)
        normals.push(normal.x, normal.y, normal.z)
        rises.push(rise)
        alongs.push(travelled + (length * step) / steps)
      }
      if (step === steps) continue
      const corner = firstVertex + step * 2
      index.push(corner, corner + 2, corner + 1, corner + 1, corner + 2, corner + 3)
    }
    travelled += length
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  geometry.setAttribute('rise', new BufferAttribute(new Float32Array(rises), 1))
  geometry.setAttribute('along', new BufferAttribute(new Float32Array(alongs), 1))
  geometry.setIndex(index)
  return geometry
}

export function createRiverWater(boatPaints: BoatPaint[], lamps: Vector4[]) {
  const boatCount = boatPaints.length
  const { sky } = ambience
  const boatPlaces = boatPaints.map(() => new Vector4(0, 0, 1, 0))
  const boatShapes = boatPaints.map(() => new Vector4(0, 0, 0, 0))
  const uniforms = {
    elapsed: ambience.elapsed,
    breeze: ambience.breeze,
    wetness: ambience.wetness,
    lampShare: lampGlow,
    zenith: { value: sky.zenith },
    horizon: { value: sky.horizon },
    skyFill: { value: sky.skyFill },
    sunColor: { value: sky.sun },
    sunDirection: { value: sky.sunDirection },
    sunStrength: { value: 0 },
    fillStrength: { value: 0 },
    reflectionStrength: { value: 0 },
    riverPlan: { value: new Vector4(DISTRICT_BOUNDS.left, DISTRICT_BOUNDS.right, RIVER.from, RIVER.to) },
    cityPlan: { value: new Vector4(RIVERSIDE_ROAD.from, QUAY.level, SQUARE.left, SQUARE.right) },
    riverLevel: { value: RIVER.level },
    bedLevel: { value: RIVER.bed },
    boatPlaces: { value: boatPlaces },
    boatShapes: { value: boatShapes },
    boatHulls: { value: boatPaints.map(({ hull }) => new Color(hull)) },
    boatUppers: { value: boatPaints.map(({ upper }) => new Color(upper)) },
    lamps: { value: lamps },
  }
  const surfaceMaterial = new ShaderMaterial({
    uniforms,
    vertexShader: surfaceVertexShader,
    fragmentShader: createSurfaceFragmentShader(boatCount, lamps.length),
  })
  const cutMaterial = new ShaderMaterial({ uniforms, vertexShader: cutVertexShader, fragmentShader: createCutFragmentShader(boatCount) })
  const surface = new Mesh(createSurfaceGeometry(), surfaceMaterial)
  const cut = new Mesh(createCutGeometry(), cutMaterial)
  const group = new Group()
  group.add(surface, cut)

  return {
    group,
    floatBoat(index: number, { x, z, turn, halfLength, halfWidth, height, wake }: FloatingShape) {
      boatPlaces[index].set(x, z, Math.cos(turn), -Math.sin(turn))
      boatShapes[index].set(halfLength, halfWidth, height, MathUtils.clamp(wake, 0, 1))
    },
    update() {
      uniforms.sunStrength.value = sky.sunStrength
      uniforms.fillStrength.value = sky.fillStrength
      uniforms.reflectionStrength.value = sky.reflectionStrength
    },
    dispose() {
      for (const { geometry, material } of [surface, cut]) {
        geometry.dispose()
        material.dispose()
      }
    },
  }
}

export type RiverWater = ReturnType<typeof createRiverWater>
