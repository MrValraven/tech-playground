import { DoubleSide, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three'
import { ambience } from '../ambience'
import { DISTRICT_BOUNDS, RIVER } from '../neighbourhood'
import { createRandom, randomBetween } from '../random'
import { loftSections } from '../loft'
import { createPaintCollector } from './paintKit'
import { strut } from './shapeKit'

const GULL_COUNT = 16
const HALF_SPAN = 0.95
const GULL_SCALE = 1.15

function createGullGeometry() {
  const paint = createPaintCollector()
  const white = { color: '#fbfaf6', roughness: 0.85 }
  paint.add(new SphereGeometry(0.13, 9, 7).scale(2.1, 0.82, 0.85), white)
  paint.add(new SphereGeometry(0.075, 8, 6).scale(1.2, 1, 0.95).translate(0.29, 0.035, 0), white)
  paint.add(strut(new Vector3(0.36, 0.03, 0), new Vector3(0.47, 0.01, 0), 0.02, 5, 0.006), { color: '#f0a81e', roughness: 0.5 })
  const tail = [-1, 1].map(side => [new Vector3(-0.2, 0.01, side * 0.05), new Vector3(-0.46, 0.015, side * 0.13)])
  paint.add(loftSections(tail), white)
  const stations = [0.03, 0.2, 0.4, 0.58, 0.76, 0.9, HALF_SPAN]
  const leading = [0.13, 0.17, 0.2, 0.15, 0.02, -0.13, -0.21]
  const trailing = [-0.13, -0.11, -0.08, -0.1, -0.15, -0.2, -0.22]
  for (const side of [-1, 1]) {
    const sections = stations.map((reach, index) => [leading[index], (leading[index] + trailing[index]) / 2, trailing[index]].map((x, row) => new Vector3(x, 0.05 + (row === 1 ? 0.022 : 0) * (1 - reach), side * reach)))
    paint.add(loftSections(side === 1 ? sections : sections.map(section => section.toReversed())), {
      colorOfTriangle: triangle => (triangle >= 16 ? '#23262a' : triangle % 4 < 2 === (side === 1) ? '#aab5bd' : '#e9ecec'),
      roughness: 0.85,
    })
  }
  return paint.merge()
}

function createGullMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.85 })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 beat;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float reach = max(abs(position.z) - 0.05, 0.0);
        float stroke = sin(beat.x - reach * 1.5);
        float dihedral = reach * 0.3 - reach * reach * 0.26;
        transformed.y += dihedral + (stroke * reach * 0.62 + stroke * reach * reach * 0.2) * beat.y;
        transformed.z *= 1.0 - reach * 0.14 * abs(stroke) * beat.y;`
      )
  }
  return material
}

export function createGulls() {
  const random = createRandom(2208)
  const geometry = createGullGeometry()
  const material = createGullMaterial()
  const mesh = new InstancedMesh(geometry, material, GULL_COUNT)
  mesh.frustumCulled = false
  mesh.castShadow = true
  const beats = new InstancedBufferAttribute(new Float32Array(GULL_COUNT * 2), 2).setUsage(DynamicDrawUsage)
  geometry.setAttribute('beat', beats)

  const { left, right } = DISTRICT_BOUNDS
  const middleZ = (RIVER.from + RIVER.to) / 2
  const flock = Array.from({ length: GULL_COUNT }, (_, index) => {
    const spread = (index + 0.5) / GULL_COUNT
    return {
      centerX: MathUtils.lerp(left + 11, right - 11, spread) + randomBetween(random, -4, 4),
      centerZ: middleZ + randomBetween(random, -2.5, 0.5),
      wander: randomBetween(random, 0.05, 0.11),
      radiusX: randomBetween(random, 3.8, 7.5),
      radiusZ: randomBetween(random, 2.6, 4.6),
      level: RIVER.level + randomBetween(random, 5.5, 14),
      pace: randomBetween(random, 0.42, 0.68) * (random() > 0.5 ? 1 : -1),
      phase: randomBetween(random, 0, Math.PI * 2),
      beatPhase: randomBetween(random, 0, 6),
      flap: 0.5,
    }
  })
  const spot = new Vector3()
  const next = new Vector3()
  const size = new Vector3(GULL_SCALE, GULL_SCALE, GULL_SCALE)
  const turned = new Quaternion()
  const attitude = new Euler()
  const matrix = new Matrix4()

  const locate = (gull: (typeof flock)[number], time: number, target: Vector3) => {
    const angle = time * gull.pace + gull.phase
    return target.set(
      gull.centerX + Math.sin(time * gull.wander + gull.phase) * 4 + Math.cos(angle) * gull.radiusX,
      gull.level + Math.sin(time * 0.37 + gull.phase * 2.3) * 1.3 + Math.sin(angle * 2) * 0.35,
      gull.centerZ + Math.sin(angle) * gull.radiusZ
    )
  }

  return {
    mesh,
    advance(frameTime: number) {
      const elapsed = ambience.elapsed.value
      flock.forEach((gull, index) => {
        locate(gull, elapsed, spot)
        locate(gull, elapsed + 0.12, next)
        const climb = (next.y - spot.y) / 0.12
        const effort = MathUtils.smoothstep(Math.sin(elapsed * 0.43 + gull.phase * 3.1) + climb * 0.5, -0.05, 0.55)
        gull.flap = MathUtils.damp(gull.flap, 0.08 + effort * 0.92, 3, frameTime)
        gull.beatPhase += frameTime * (4.5 + gull.flap * 8.5)
        const headingX = next.x - spot.x
        const headingZ = next.z - spot.z
        const bank = gull.pace > 0 ? 0.42 : -0.42
        turned.setFromEuler(attitude.set(bank, Math.atan2(-headingZ, headingX), Math.atan2(climb * 0.12, Math.hypot(headingX, headingZ)), 'YZX'))
        mesh.setMatrixAt(index, matrix.compose(spot, turned, size))
        beats.setXY(index, gull.beatPhase, gull.flap)
      })
      mesh.instanceMatrix.needsUpdate = true
      beats.needsUpdate = true
    },
    dispose() {
      mesh.dispose()
      geometry.dispose()
      material.dispose()
    },
  }
}
