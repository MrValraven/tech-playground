import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { ambience } from '../ambience'

export const PUFFS_PER_WHEELSET = 7

const DAY_SPRAY = new Color('#eef3f4')
const NIGHT_SPRAY = new Color('#8f9cbf')

export function createSpray(emitterCount: number) {
  const capacity = emitterCount * PUFFS_PER_WHEELSET
  const plane = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.attributes.position)
  geometry.setAttribute('uv', plane.attributes.uv)
  const places = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage)
  const strengths = new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage)
  geometry.setAttribute('place', places)
  geometry.setAttribute('strength', strengths)
  geometry.instanceCount = capacity
  const tint = { value: new Color() }
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { tint },
    vertexShader: `
      attribute vec4 place;
      attribute float strength;
      varying vec2 spot;
      varying float density;
      void main() {
        spot = uv * 2.0 - 1.0;
        density = strength;
        vec4 center = viewMatrix * vec4(place.xyz, 1.0);
        center.xy += position.xy * place.w;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying vec2 spot;
      varying float density;
      void main() {
        float reach = clamp(1.0 - length(spot), 0.0, 1.0);
        float speckle = 0.7 + 0.3 * sin(spot.x * 17.0 + density * 40.0) * sin(spot.y * 19.0);
        gl_FragColor = vec4(tint, reach * reach * speckle * density);
      }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 4

  return {
    mesh,
    emit(emitter: number, x: number, y: number, z: number, headingX: number, headingZ: number, width: number, force: number) {
      const elapsed = ambience.elapsed.value
      for (let puff = 0; puff < PUFFS_PER_WHEELSET; puff++) {
        const index = emitter * PUFFS_PER_WHEELSET + puff
        const age = (elapsed * 1.7 + puff / PUFFS_PER_WHEELSET + emitter * 0.37) % 1
        const side = puff % 2 === 0 ? 1 : -1
        const back = 0.15 + age * 1.5
        const spread = side * (width + age * 0.22)
        const rise = 0.12 + Math.sin(age * Math.PI * 0.75) * 0.34
        places.setXYZW(index, x - headingX * back - headingZ * spread, y + rise, z - headingZ * back + headingX * spread, 0.3 + age * 0.75)
        strengths.setX(index, force * (1 - age) * 0.5 * ambience.wetness.value)
      }
    },
    update() {
      mesh.visible = ambience.wetness.value > 0.03
      tint.value.lerpColors(DAY_SPRAY, NIGHT_SPRAY, ambience.sky.nightShare)
      places.needsUpdate = true
      strengths.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      plane.dispose()
    },
  }
}

export type Spray = ReturnType<typeof createSpray>
