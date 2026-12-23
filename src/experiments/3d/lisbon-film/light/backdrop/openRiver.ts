import { Mesh, ShaderMaterial } from 'three'
import type { IUniform, Scene, Texture, Vector4 } from 'three'
import { createWaveSlopes } from './cloudNoise'
import { farBoatCount } from './farBoats'
import type { FarBoats } from './farBoats'
import { skyUniforms } from './skyLight'
import { createWaterFragmentShader, waterVertexShader } from './waterShader'
import { createWaterSurface } from './waterSurface'

const DRAWN_AFTER_THE_TOWN = 20

type StripUniforms = Record<string, IUniform> & { boatPlaces: IUniform<Vector4[]>; lamps: IUniform<Vector4[]> }

const isStrip = (uniforms: Record<string, IUniform>): uniforms is StripUniforms => 'boatPlaces' in uniforms && 'lamps' in uniforms

function findStripUniforms(scene: Scene) {
  let found: StripUniforms | null = null
  scene.traverse(part => {
    if (found || !(part instanceof Mesh) || !(part.material instanceof ShaderMaterial)) return
    const { uniforms } = part.material
    if (isStrip(uniforms)) found = uniforms
  })
  return found as StripUniforms | null
}

export function createOpenRiver(boats: FarBoats, noise: Texture) {
  const waveSlopes = createWaveSlopes()
  const geometry = createWaterSurface()
  const unseen = new ShaderMaterial({ visible: false })
  const mesh = new Mesh<typeof geometry, ShaderMaterial>(geometry, unseen)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = DRAWN_AFTER_THE_TOWN

  return {
    mesh,
    joinStrip(scene: Scene) {
      if (mesh.visible) return
      const strip = findStripUniforms(scene)
      if (!strip) return
      mesh.material = new ShaderMaterial({
        uniforms: { ...skyUniforms,
          ...strip,
          noise: { value: noise },
          waveSlopes: { value: waveSlopes },
          farBoatPlaces: boats.reflections.places, farBoatPaints: boats.reflections.paints },
        vertexShader: waterVertexShader,
        fragmentShader: createWaterFragmentShader(strip.boatPlaces.value.length, strip.lamps.value.length, farBoatCount),
      })
      mesh.visible = true
    },
    dispose() {
      geometry.dispose()
      waveSlopes.dispose()
      unseen.dispose()
      mesh.material.dispose()
    },
  }
}
